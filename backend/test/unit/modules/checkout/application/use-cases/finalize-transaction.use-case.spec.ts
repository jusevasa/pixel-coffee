import { FakeInventoryRepository } from '@test/fakes/checkout/fake-inventory.repository';
import { FakeTransactionRepository } from '@test/fakes/checkout/fake-transaction.repository';
import { FakeUnitOfWork } from '@test/fakes/checkout/fake-unit-of-work';
import { InMemoryCheckoutDb } from '@test/fakes/checkout/in-memory-checkout-db';
import { FixedClock } from '@test/fakes/fixed-clock';
import { buildNewDelivery, buildNewTransaction, totalFor } from '@test/support/checkout.factory';
import { buildProduct } from '@test/support/product.factory';
import { ProductRecord } from '@/modules/catalog/domain/interfaces/product.interface';
import { Outcome } from '@/modules/checkout/application/types/finalize-outcome.types';
import { FinalizeTransactionUseCase } from '@/modules/checkout/application/use-cases/finalize-transaction.use-case';
import { GatewayStatus } from '@/modules/payments/domain/enums/gateway-status.enum';
import { GatewayTransaction } from '@/modules/payments/domain/interfaces/gateway-transaction.interface';
import { AppErrors } from '@/shared/errors/app-errors';
import { err, ok } from '@/shared/utils/result';

const CLOCK_START = '2026-12-13T10:20:00.000Z';

let paidInCents = 0;

function gateway(status: GatewayTransaction['status'], message: string | null = null): Outcome {
  return {
    kind: 'gateway',
    result: {
      id: 'acquirer-1',
      reference: 'PXL-1',
      status,
      statusMessage: message,
      amountInCents: paidInCents,
      currency: 'COP',
    },
  };
}

describe('FinalizeTransactionUseCase', () => {
  let product: ProductRecord;
  let db: InMemoryCheckoutDb;
  let clock: FixedClock;
  let useCase: FinalizeTransactionUseCase;
  let transactionId: string;

  async function seed(
    options: { stock?: number; quantity?: number; nextCopyNumber?: number } = {},
  ) {
    product = buildProduct({
      stock: options.stock ?? 6,
      nextCopyNumber: options.nextCopyNumber ?? 4,
      editionSize: 10,
    });
    paidInCents = totalFor(options.quantity ?? 1);
    db = new InMemoryCheckoutDb([product]);
    const unitOfWork = new FakeUnitOfWork(db);
    clock = new FixedClock(CLOCK_START);
    useCase = new FinalizeTransactionUseCase(new FakeTransactionRepository(db), unitOfWork, clock);
    const seeded = await unitOfWork.run(async (repos) => {
      const customer = await repos.customers.upsert(
        { email: 'laura@correo.com', fullName: 'Laura Gómez', phone: '3001234567' },
        clock.now(),
      );
      const transaction = buildNewTransaction(customer.id, product.id, {
        quantity: options.quantity ?? 1,
      });
      await repos.transactions.insert(transaction);
      await repos.deliveries.insert(buildNewDelivery(transaction.id), clock.now());
      return ok(transaction.id);
    });
    if (!seeded.ok) throw new Error('seed failed');
    transactionId = seeded.value;
  }

  const run = (outcome: Outcome) => useCase.execute({ transactionId, outcome });
  const stock = () => db.products.get(product.id)?.stock;
  const nextCopy = () => db.products.get(product.id)?.nextCopyNumber;
  const status = () => db.transactions.get(transactionId)?.status;
  const deliveryOf = () =>
    [...db.deliveries.values()].find((d) => d.transactionId === transactionId);

  function setStock(value: number) {
    const stored = db.products.get(product.id);
    if (stored) stored.stock = value;
  }

  beforeEach(async () => {
    await seed();
  });

  it('approved assigns copy 4, advances to 5 and marks delivery ASSIGNED', async () => {
    const result = await run(gateway(GatewayStatus.Approved, 'Aprobada'));

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.transaction.status).toBe('APPROVED');
    expect(result.value.transaction.statusMessage).toBe('Aprobada');
    expect(result.value.transaction.gatewayTransactionId).toBe('acquirer-1');
    expect(result.value.transaction.finalizedAt).toEqual(new Date(CLOCK_START));
    expect(result.value.items[0].assignedCopies).toEqual([4]);
    expect(result.value.delivery.status).toBe('ASSIGNED');
    expect(nextCopy()).toBe(5);
    expect(stock()).toBe(6);
  });

  it('approved twice is idempotent', async () => {
    await run(gateway(GatewayStatus.Approved));
    const second = await run(gateway(GatewayStatus.Approved));

    expect(second.ok).toBe(true);
    if (!second.ok) return;
    expect(second.value.items[0].assignedCopies).toEqual([4]);
    expect(nextCopy()).toBe(5);
  });

  it('declined releases the reserved stock', async () => {
    const result = await run(gateway(GatewayStatus.Declined, 'Rechazada'));

    expect(result.ok).toBe(true);
    expect(status()).toBe('DECLINED');
    expect(stock()).toBe(7);
    expect(deliveryOf()?.status).toBe('CANCELLED');
    expect(deliveryOf()?.cancelReason).toBeNull();
  });

  it('error after approved does nothing', async () => {
    await run(gateway(GatewayStatus.Approved));
    await run(gateway(GatewayStatus.Error));

    expect(status()).toBe('APPROVED');
    expect(stock()).toBe(6);
    expect(deliveryOf()?.status).toBe('ASSIGNED');
  });

  it('expire releases stock and sets EXPIRED', async () => {
    const result = await run({ kind: 'expire' });

    expect(result.ok).toBe(true);
    expect(status()).toBe('EXPIRED');
    expect(db.transactions.get(transactionId)?.statusMessage).toBe('RESERVATION_EXPIRED');
    expect(stock()).toBe(7);
    expect(deliveryOf()?.status).toBe('CANCELLED');
  });

  it('late approval after expiry re-reserves and assigns', async () => {
    await run({ kind: 'expire' });
    expect(stock()).toBe(7);

    const result = await run(gateway(GatewayStatus.Approved));

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.transaction.status).toBe('APPROVED');
    expect(result.value.items[0].assignedCopies).toEqual([4]);
    expect(result.value.delivery.status).toBe('ASSIGNED');
    expect(stock()).toBe(6);
  });

  it('an approval for another amount ends in ERROR for review and releases the stock', async () => {
    paidInCents -= 1;

    const result = await run(gateway(GatewayStatus.Approved));

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.transaction.status).toBe('ERROR');
    expect(result.value.transaction.needsReview).toBe(true);
    expect(result.value.transaction.statusMessage).toBe('AMOUNT_MISMATCH');
    expect(result.value.transaction.gatewayTransactionId).toBe('acquirer-1');
    expect(result.value.items[0].assignedCopies).toEqual([]);
    expect(result.value.delivery.status).toBe('CANCELLED');
    expect(nextCopy()).toBe(4);
    expect(stock()).toBe(7);
  });

  it('an approval in another currency is not accepted', async () => {
    const outcome = gateway(GatewayStatus.Approved);
    if (outcome.kind !== 'gateway') return;

    const result = await run({ ...outcome, result: { ...outcome.result, currency: 'USD' } });

    expect(result.ok && result.value.transaction.status).toBe('ERROR');
    expect(result.ok && result.value.items[0].assignedCopies).toEqual([]);
  });

  it('a late approval for another amount stays EXPIRED and is flagged for review', async () => {
    await run({ kind: 'expire' });
    paidInCents -= 1;

    const result = await run(gateway(GatewayStatus.Approved));

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.transaction.status).toBe('EXPIRED');
    expect(result.value.transaction.needsReview).toBe(true);
    expect(result.value.transaction.statusMessage).toBe('AMOUNT_MISMATCH');
    expect(result.value.items[0].assignedCopies).toEqual([]);
    expect(stock()).toBe(7);
  });

  it('late approval without stock goes to review', async () => {
    await run({ kind: 'expire' });
    setStock(0);

    const result = await run(gateway(GatewayStatus.Approved));

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.transaction.status).toBe('APPROVED');
    expect(result.value.transaction.needsReview).toBe(true);
    expect(result.value.transaction.statusMessage).toBe('OUT_OF_STOCK_AFTER_PAYMENT');
    expect(result.value.delivery.status).toBe('CANCELLED');
    expect(result.value.delivery.cancelReason).toBe('OUT_OF_STOCK_AFTER_PAYMENT');
    expect(result.value.items[0].assignedCopies).toEqual([]);
    expect(nextCopy()).toBe(4);
    expect(stock()).toBe(0);
  });

  it('late approval throws and rolls back when a reservation fails after the stock check', async () => {
    await run({ kind: 'expire' });
    const reserve = jest
      .spyOn(FakeInventoryRepository.prototype, 'reserveStock')
      .mockResolvedValue(false);

    const approving = run(gateway(GatewayStatus.Approved)).finally(() => reserve.mockRestore());

    await expect(approving).rejects.toThrow(
      `Stock reservation failed under lock for product ${product.id}`,
    );
    expect(status()).toBe('EXPIRED');
    expect(stock()).toBe(7);
    expect(nextCopy()).toBe(4);
    expect(db.copies.size).toBe(0);
    expect(deliveryOf()?.status).toBe('CANCELLED');
  });

  it('approved with an exhausted edition returns Conflict and stays PENDING', async () => {
    await seed({ nextCopyNumber: 10, quantity: 2 });

    const result = await run(gateway(GatewayStatus.Approved));

    expect(result).toEqual(err(AppErrors.conflict('EDITION_EXHAUSTED')));
    expect(status()).toBe('PENDING');
    expect(nextCopy()).toBe(10);
    expect(db.copies.size).toBe(0);
  });

  it('approved for a work that no longer exists returns NotFound and stays PENDING', async () => {
    db.products.delete(product.id);

    const result = await run(gateway(GatewayStatus.Approved));

    expect(result).toEqual(err(AppErrors.notFound('Product')));
    expect(status()).toBe('PENDING');
    expect(db.copies.size).toBe(0);
  });

  it('pending outcome only stores the gateway id', async () => {
    const result = await run(gateway(GatewayStatus.Pending));

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.transaction.status).toBe('PENDING');
    expect(result.value.transaction.gatewayTransactionId).toBe('acquirer-1');
    expect(result.value.transaction.finalizedAt).toBeNull();
    expect(stock()).toBe(6);
    expect(result.value.delivery.status).toBe('PENDING');
  });

  it('rejected ends in ERROR with PAYMENT_REJECTED and releases stock', async () => {
    const result = await run({ kind: 'rejected' });

    expect(result.ok).toBe(true);
    expect(status()).toBe('ERROR');
    expect(db.transactions.get(transactionId)?.statusMessage).toBe('PAYMENT_REJECTED');
    expect(stock()).toBe(7);
    expect(deliveryOf()?.status).toBe('CANCELLED');
  });

  it('unknown transaction returns NotFound', async () => {
    const result = await useCase.execute({
      transactionId: '00000000-0000-4000-8000-0000000000ff',
      outcome: gateway(GatewayStatus.Approved),
    });

    expect(result).toEqual(err(AppErrors.notFound('Transaction')));
  });
});
