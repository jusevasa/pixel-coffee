import { FakeInventoryRepository } from '@test/fakes/checkout/fake-inventory.repository';
import { FakeTransactionRepository } from '@test/fakes/checkout/fake-transaction.repository';
import { FakeUnitOfWork } from '@test/fakes/checkout/fake-unit-of-work';
import { InMemoryCheckoutDb } from '@test/fakes/checkout/in-memory-checkout-db';
import { FakePaymentGateway } from '@test/fakes/fake-payment-gateway';
import { FakePaymentGatewayRegistry } from '@test/fakes/fake-payment-gateway-registry';
import { FakeProductReader } from '@test/fakes/fake-product-reader';
import { FixedClock } from '@test/fakes/fixed-clock';
import { SequenceIds } from '@test/fakes/sequence-ids';
import { SEED_PRODUCTS } from '@/database/seed-data';
import { CreateTransactionPayload } from '@/modules/checkout/application/commands/create-transaction.command';
import { fingerprint } from '@/modules/checkout/application/services/request-fingerprint';
import { CreateTransactionUseCase } from '@/modules/checkout/application/use-cases/create-transaction.use-case';
import { FinalizeTransactionUseCase } from '@/modules/checkout/application/use-cases/finalize-transaction.use-case';
import { CardBrand } from '@/modules/checkout/domain/enums/card-brand.enum';
import { TransactionRecord } from '@/modules/checkout/domain/interfaces/transaction.interface';
import { GatewayStatus } from '@/modules/payments/domain/enums/gateway-status.enum';
import { CityCode } from '@/shared/enums/city-code.enum';
import { AppErrors } from '@/shared/errors/app-errors';
import { err, ok } from '@/shared/utils/result';

const JWT = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.c2lnbmF0dXJl';

function validInput(): CreateTransactionPayload {
  return {
    items: [{ productId: 'id-tinto-espacial', quantity: 1 }],
    customer: { email: 'laura@correo.com', fullName: 'Laura Gómez', phone: '300 123 4567' },
    delivery: { cityCode: 'BOG', addressLine: 'Calle 45 # 12-30' },
    payment: {
      cardToken: 'tok_stagtest_abc12345',
      installments: 1,
      brand: 'VISA',
      last4: '4242',
      acceptanceToken: JWT,
      personalAuthToken: JWT,
    },
  };
}

class RacingTransactions extends FakeTransactionRepository {
  private raced = false;

  async findByIdempotencyKey(key: string): Promise<TransactionRecord | null> {
    if (this.raced) return super.findByIdempotencyKey(key);
    this.raced = true;
    return null;
  }
}

describe('CreateTransactionUseCase', () => {
  const products = SEED_PRODUCTS.map((p) => ({ ...p, id: `id-${p.slug}` }));
  let db: InMemoryCheckoutDb;
  let unitOfWork: FakeUnitOfWork;
  let gateway: FakePaymentGateway;
  let useCase: CreateTransactionUseCase;

  function build(
    Transactions: typeof FakeTransactionRepository = FakeTransactionRepository,
    others: FakePaymentGateway[] = [],
    activeProvider = 'acquirer',
  ) {
    db = new InMemoryCheckoutDb(products);
    unitOfWork = new FakeUnitOfWork(db);
    const transactions = new Transactions(db);
    gateway = new FakePaymentGateway();
    const clock = new FixedClock('2026-12-13T15:00:00Z');
    useCase = new CreateTransactionUseCase(
      new FakeProductReader(db),
      new FakePaymentGatewayRegistry([gateway, ...others], activeProvider),
      transactions,
      unitOfWork,
      new FinalizeTransactionUseCase(transactions, unitOfWork, clock),
      clock,
      new SequenceIds(),
    );
  }

  const stock = (slug = 'tinto-espacial') => db.products.get(`id-${slug}`)?.stock;
  const run = (input = validInput(), key = 'key-1') =>
    useCase.execute({ ...input, idempotencyKey: key });
  const withItems = (...items: [string, number][]): CreateTransactionPayload => ({
    ...validInput(),
    items: items.map(([slug, quantity]) => ({ productId: `id-${slug}`, quantity })),
  });

  beforeEach(() => {
    build();
    gateway.chargeResult = ok({
      id: 'acquirer-1',
      reference: 'PC-000001-3F9A1C',
      status: GatewayStatus.Pending,
      statusMessage: null,
      amountInCents: 0,
      currency: 'COP',
    });
  });

  it('create reserves stock and returns PENDING when the gateway is pending', async () => {
    const result = await run();
    expect(result.ok && result.value.transaction).toMatchObject({
      status: 'PENDING',
      reference: 'PC-000001-000001',
      reservationExpiresAt: new Date('2026-12-13T15:15:00Z'),
    });
    expect(stock()).toBe(6);
  });

  it('create_finalizes_immediately_when_gateway_returns_final_status', async () => {
    gateway.chargeResult = ok({
      id: 'acquirer-1',
      reference: 'PC-000001-3F9A1C',
      status: GatewayStatus.Approved,
      statusMessage: null,
      amountInCents: 0,
      currency: 'COP',
    });
    const result = await run();
    expect(result.ok && result.value.transaction.status).toBe('APPROVED');
    expect(result.ok && result.value.items[0].assignedCopies).toEqual([4]);
  });

  it('create with declined releases the stock immediately', async () => {
    gateway.chargeResult = ok({
      id: 'acquirer-1',
      reference: 'PC-000001-3F9A1C',
      status: GatewayStatus.Declined,
      statusMessage: 'x',
      amountInCents: 0,
      currency: 'COP',
    });
    const result = await run();
    expect(result.ok && result.value.transaction.status).toBe('DECLINED');
    expect(stock()).toBe(7);
  });

  it('the stored request fingerprint does not depend on the idempotency key', async () => {
    await run(validInput(), 'key-1');
    await run(validInput(), 'key-2');
    const prints = [...db.transactions.values()].map((t) => t.requestFingerprint);
    expect(prints).toHaveLength(2);
    expect(prints[0]).toBe(prints[1]);
  });

  it('create with the same idempotency key returns the same transaction without charging again', async () => {
    const first = await run();
    const second = await run();
    expect(first.ok && second.ok && second.value.transaction.id).toBe(
      first.ok ? first.value.transaction.id : '',
    );
    expect(gateway.chargeCalls).toHaveLength(1);
    expect(stock()).toBe(6);
  });

  it('create with the same key and fresh consent tokens returns the same transaction without charging again', async () => {
    const first = await run();
    const retry = validInput();
    retry.payment.acceptanceToken = 'fresh.acceptance.token';
    retry.payment.personalAuthToken = 'fresh.personal.token';
    const second = await run(retry);
    expect(first.ok && second.ok && second.value.transaction.id).toBe(
      first.ok ? first.value.transaction.id : '',
    );
    expect(gateway.chargeCalls).toHaveLength(1);
    expect(stock()).toBe(6);
  });

  it('create with the same key and a different body returns IdempotencyConflict', async () => {
    await run();
    const result = await run(withItems(['tinto-espacial', 2]));
    expect(!result.ok && result.error.kind).toBe('IdempotencyConflict');
  });

  it('create out of stock never calls the gateway', async () => {
    const result = await run(withItems(['grano-dormilon', 1]));
    expect(result).toEqual(
      err(AppErrors.outOfStock([{ productId: 'id-grano-dormilon', requested: 1, available: 0 }])),
    );
    expect(gateway.chargeCalls).toHaveLength(0);
  });

  it('create returns NotFound when one of the works is unknown', async () => {
    const result = await run({
      ...validInput(),
      items: [
        { productId: 'id-tinto-espacial', quantity: 1 },
        { productId: 'nope', quantity: 1 },
      ],
    });
    expect(result).toEqual(err(AppErrors.notFound('Product')));
    expect(stock()).toBe(7);
  });

  it('create with two works reserves both and prices the order once', async () => {
    const result = await run(withItems(['tinto-espacial', 1], ['moka-cohete', 2]));
    expect(result.ok && result.value.transaction.amounts).toEqual({
      subtotalInCents: 26000000,
      baseFeeInCents: 300000,
      deliveryFeeInCents: 800000,
      totalInCents: 27100000,
    });
    expect(
      result.ok && result.value.items.map(({ item }) => [item.productId, item.quantity]),
    ).toEqual([
      ['id-moka-cohete', 2],
      ['id-tinto-espacial', 1],
    ]);
    expect(stock('tinto-espacial')).toBe(6);
    expect(stock('moka-cohete')).toBe(10);
    expect(gateway.chargeCalls).toHaveLength(1);
    expect(gateway.chargeCalls[0].amountInCents).toBe(27100000);
  });

  it('create with one short work answers OutOfStock with its shortage and changes no stock', async () => {
    const result = await run(withItems(['tinto-espacial', 1], ['grano-vueltiao', 3]));
    expect(result).toEqual(
      err(AppErrors.outOfStock([{ productId: 'id-grano-vueltiao', requested: 3, available: 2 }])),
    );
    expect(stock('tinto-espacial')).toBe(7);
    expect(stock('grano-vueltiao')).toBe(2);
    expect(db.transactions.size).toBe(0);
    expect(gateway.chargeCalls).toHaveLength(0);
  });

  it('create lists every short work in productId order', async () => {
    const result = await run(withItems(['grano-vueltiao', 3], ['grano-dormilon', 2]));
    expect(result).toEqual(
      err(
        AppErrors.outOfStock([
          { productId: 'id-grano-dormilon', requested: 2, available: 0 },
          { productId: 'id-grano-vueltiao', requested: 3, available: 2 },
        ]),
      ),
    );
  });

  it('create locks the works in productId order', async () => {
    const lock = jest.spyOn(FakeInventoryRepository.prototype, 'lockProducts');
    await run(withItems(['tinto-espacial', 1], ['moka-cohete', 1], ['chiva-cafetera', 1]));
    const lockedIds = lock.mock.calls.map(([ids]) => ids);
    lock.mockRestore();
    expect(lockedIds).toEqual([['id-chiva-cafetera', 'id-moka-cohete', 'id-tinto-espacial']]);
  });

  it('create throws and rolls back every reservation when a reserve fails under the lock', async () => {
    const realReserve = FakeInventoryRepository.prototype.reserveStock;
    const reserve = jest
      .spyOn(FakeInventoryRepository.prototype, 'reserveStock')
      .mockImplementationOnce(function (this: FakeInventoryRepository, productId, quantity) {
        return realReserve.call(this, productId, quantity);
      })
      .mockResolvedValueOnce(false);
    let reservedIds: string[] = [];
    const placing = run(withItems(['tinto-espacial', 1], ['moka-cohete', 2])).finally(() => {
      reservedIds = reserve.mock.calls.map(([productId]) => productId);
      reserve.mockRestore();
    });
    await expect(placing).rejects.toThrow(
      'Stock reservation failed under lock for product id-tinto-espacial',
    );
    expect(reservedIds).toEqual(['id-moka-cohete', 'id-tinto-espacial']);
    expect(stock('moka-cohete')).toBe(12);
    expect(stock('tinto-espacial')).toBe(7);
    expect(db.transactions.size).toBe(0);
    expect(db.items.size).toBe(0);
    expect(gateway.chargeCalls).toHaveLength(0);
  });

  it('a replay with the same key and reordered items returns the existing transaction', async () => {
    const first = await run(withItems(['tinto-espacial', 1], ['moka-cohete', 2]));
    const second = await run(withItems(['moka-cohete', 2], ['tinto-espacial', 1]));
    expect(first.ok && second.ok && second.value.transaction.id).toBe(
      first.ok ? first.value.transaction.id : '',
    );
    expect(gateway.chargeCalls).toHaveLength(1);
    expect(stock('tinto-espacial')).toBe(6);
    expect(stock('moka-cohete')).toBe(10);
  });

  it('a replay with the same key and a productId in another case returns the existing transaction', async () => {
    const first = await run(withItems(['tinto-espacial', 1], ['moka-cohete', 2]));
    const shouted = withItems(['tinto-espacial', 1], ['moka-cohete', 2]);
    shouted.items[0].productId = shouted.items[0].productId.toUpperCase();
    const second = await run(shouted);
    expect(second.ok && second.value.transaction.id).toBe(
      first.ok ? first.value.transaction.id : 'first failed',
    );
    expect(gateway.chargeCalls).toHaveLength(1);
    expect(stock('tinto-espacial')).toBe(6);
    expect(stock('moka-cohete')).toBe(10);
  });

  it('create reports an invalid list of works under items', async () => {
    const result = await run(withItems(['tinto-espacial', 1], ['tinto-espacial', 2]));
    expect(!result.ok && result.error.kind === 'Validation' && result.error.fields).toEqual({
      items: 'Cada obra puede ir una sola vez',
    });
  });

  it('create reports every invalid field at once', async () => {
    const input = validInput();
    input.customer.email = 'nope';
    input.customer.phone = '123';
    const result = await run(input);
    expect(!result.ok && result.error.kind === 'Validation' && result.error.fields).toEqual(
      expect.objectContaining({
        'customer.email': expect.any(String),
        'customer.phone': expect.any(String),
      }),
    );
  });

  it('create keeps PENDING when the gateway is unavailable', async () => {
    gateway.chargeResult = err(AppErrors.gatewayUnavailable());
    const result = await run();
    expect(result.ok && result.value.transaction.status).toBe('PENDING');
    expect(stock()).toBe(6);
  });

  it('create keeps PENDING when the gateway fails with any other error', async () => {
    gateway.chargeResult = err(AppErrors.unauthorized());
    const result = await run();
    expect(result.ok && result.value.transaction.status).toBe('PENDING');
  });

  it('create charges with the active gateway and records its provider', async () => {
    const active = new FakePaymentGateway('fake-a', 'Fake A');
    active.chargeResult = ok({
      id: 'fake-a-1',
      reference: 'PC-000001-000001',
      status: GatewayStatus.Pending,
      statusMessage: null,
      amountInCents: 0,
      currency: 'COP',
    });
    build(FakeTransactionRepository, [active], 'fake-a');
    const result = await run();
    expect(active.chargeCalls).toHaveLength(1);
    expect(gateway.chargeCalls).toHaveLength(0);
    expect(result.ok && result.value.transaction.paymentProvider).toBe('fake-a');
    expect(result.ok && result.value.transaction.gatewayTransactionId).toBe('fake-a-1');
  });

  it('create sends the integrity inputs to the gateway', async () => {
    await run();
    expect(gateway.chargeCalls[0]).toMatchObject({
      reference: 'PC-000001-000001',
      amountInCents: 10100000,
      customerPhone: '3001234567',
    });
  });

  it('payment rejected ends in ERROR and releases stock', async () => {
    gateway.chargeResult = err(AppErrors.paymentRejected());
    const result = await run();
    expect(result.ok && result.value.transaction.status).toBe('ERROR');
    expect(stock()).toBe(7);
  });

  it('does not persist card or acceptance tokens', async () => {
    await run();
    const stored = JSON.stringify([...db.transactions.values()]);
    expect(stored).not.toContain('tok_stagtest');
    expect(stored).not.toContain(JWT);
  });

  async function insertOriginal(): Promise<void> {
    await unitOfWork.run(async (repos) => {
      const customer = await repos.customers.upsert(
        { email: 'laura@correo.com', fullName: 'Laura Gómez', phone: '3001234567' },
        new Date(),
      );
      await repos.inventory.reserveStock('id-tinto-espacial', 1);
      await repos.transactions.insert({
        id: 'existing',
        reference: 'PC-000099-3F9A1C',
        idempotencyKey: 'key-1',
        requestFingerprint: fingerprint(validInput()),
        customerId: customer.id,
        items: [
          {
            id: 'existing-item',
            productId: 'id-tinto-espacial',
            quantity: 1,
            unitPriceInCents: 9000000,
            subtotalInCents: 9000000,
          },
        ],
        amounts: {
          subtotalInCents: 9000000,
          baseFeeInCents: 300000,
          deliveryFeeInCents: 800000,
          totalInCents: 10100000,
        },
        cardBrand: CardBrand.Visa,
        cardLast4: '4242',
        installments: 1,
        paymentProvider: 'acquirer',
        reservationExpiresAt: new Date('2026-12-13T15:15:00Z'),
        createdAt: new Date('2026-12-13T15:00:00Z'),
      });
      await repos.deliveries.insert(
        {
          id: 'd1',
          transactionId: 'existing',
          recipientName: 'Laura Gómez',
          phone: '3001234567',
          cityCode: CityCode.Bog,
          addressLine: 'Calle 45 # 12-30',
          addressDetail: null,
          feeInCents: 800000,
        },
        new Date(),
      );
      return ok(undefined);
    });
  }

  it('retries the idempotency lookup once after a duplicate key race', async () => {
    build(RacingTransactions);
    gateway.chargeResult = ok({
      id: 'w',
      reference: 'PC-000001-3F9A1C',
      status: GatewayStatus.Pending,
      statusMessage: null,
      amountInCents: 0,
      currency: 'COP',
    });
    await insertOriginal();
    const result = await run();
    expect(result.ok && result.value.transaction.id).toBe('existing');
    expect(gateway.chargeCalls).toHaveLength(0);
  });

  describe('a same-key request that loses the last copy to its own original', () => {
    beforeEach(async () => {
      build(RacingTransactions);
      const product = db.products.get('id-tinto-espacial');
      if (product) db.products.set(product.id, { ...product, stock: 1 });
      await insertOriginal();
    });

    it('with the same body returns the original transaction instead of OutOfStock', async () => {
      const result = await run();
      expect(result.ok && result.value.transaction.id).toBe('existing');
      expect(gateway.chargeCalls).toHaveLength(0);
      expect(stock()).toBe(0);
    });

    it('with another body answers IdempotencyConflict instead of OutOfStock', async () => {
      const other = validInput();
      other.customer.email = 'otra@correo.com';
      const result = await run(other);
      expect(result).toEqual(err(AppErrors.idempotencyConflict()));
      expect(gateway.chargeCalls).toHaveLength(0);
      expect(stock()).toBe(0);
    });
  });
});
