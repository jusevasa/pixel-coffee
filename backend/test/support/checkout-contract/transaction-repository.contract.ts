import { randomUUID } from 'node:crypto';
import { buildNewTransactionItem } from '@test/support/checkout.factory';
import { CheckoutHandle } from '@test/support/checkout-contract/checkout-handle';
import { NOW, seedTransaction } from '@test/support/checkout-contract/checkout-seed';
import { MakeCheckout } from '@test/support/checkout-contract/make-checkout';
import { buildProduct } from '@test/support/product.factory';
import { ProductRecord } from '@/modules/catalog/domain/interfaces/product.interface';
import { UnitOfWork } from '@/modules/checkout/application/ports/out/unit-of-work.port';
import { NewTransaction } from '@/modules/checkout/domain/interfaces/new-transaction.interface';
import { TransactionStatus } from '@/shared/enums/transaction-status.enum';
import { ok } from '@/shared/utils/result';

export function describeTransactionRepositoryContract(
  name: string,
  makeCheckout: MakeCheckout,
): void {
  describe(`${name} contract`, () => {
    let handle: CheckoutHandle;
    let product: ProductRecord;

    beforeEach(async () => {
      product = buildProduct();
      handle = await makeCheckout([product]);
    });

    afterEach(async () => {
      await handle.close();
    });

    const run: UnitOfWork['run'] = (work) => handle.unitOfWork.run(work);
    const transactions = () => handle.repos.transactions;
    const seed = (overrides: Partial<NewTransaction> = {}) =>
      seedTransaction(handle.unitOfWork, product.id, overrides);

    it('update only changes rows in an allowed status', async () => {
      const created = await seed();
      const approved = await run(async (repos) =>
        ok(
          await repos.transactions.update(
            created.id,
            [TransactionStatus.Pending],
            { status: TransactionStatus.Approved },
            NOW,
          ),
        ),
      );
      expect(approved.ok && approved.value?.status).toBe('APPROVED');
      const declined = await run(async (repos) =>
        ok(
          await repos.transactions.update(
            created.id,
            [TransactionStatus.Pending],
            { status: TransactionStatus.Declined },
            NOW,
          ),
        ),
      );
      expect(declined).toEqual(ok(null));
      expect((await transactions().findByReference(created.reference))?.status).toBe('APPROVED');
    });

    it('update returns null for an empty from list', async () => {
      const created = await seed();
      const result = await run(async (repos) =>
        ok(
          await repos.transactions.update(
            created.id,
            [],
            { status: TransactionStatus.Approved },
            NOW,
          ),
        ),
      );
      expect(result).toEqual(ok(null));
      expect((await transactions().findByReference(created.reference))?.status).toBe('PENDING');
    });

    it('update sets updated_at from the given clock and applies the patch', async () => {
      const created = await seed();
      const later = new Date('2026-12-13T11:30:00.000Z');
      const result = await run(async (repos) =>
        ok(
          await repos.transactions.update(
            created.id,
            [TransactionStatus.Pending],
            {
              status: TransactionStatus.Approved,
              gatewayTransactionId: 'gw-1',
              statusMessage: 'ok',
              needsReview: true,
              finalizedAt: later,
            },
            later,
          ),
        ),
      );
      expect(result.ok && result.value).toMatchObject({
        status: 'APPROVED',
        gatewayTransactionId: 'gw-1',
        statusMessage: 'ok',
        needsReview: true,
        finalizedAt: later,
        updatedAt: later,
      });
    });

    it('store_returns_amounts_and_stock_as_numbers', async () => {
      const created = await seed();
      const details = await transactions().findDetails(created.id);
      expect(typeof details?.transaction.amounts.totalInCents).toBe('number');
      expect(typeof details?.transaction.amounts.subtotalInCents).toBe('number');
      expect(typeof details?.delivery.feeInCents).toBe('number');
      expect(typeof details?.items[0].item.unitPriceInCents).toBe('number');
      expect(typeof details?.items[0].item.subtotalInCents).toBe('number');
      expect(typeof details?.items[0].product.stock).toBe('number');
      expect(typeof details?.items[0].product.priceInCents).toBe('number');
    });

    it('findDetails joins product, customer, delivery and copies', async () => {
      const created = await seed();
      await run(async (repos) => {
        await repos.inventory.insertAssignedCopies(created.items[0].id, product.id, [3, 1]);
        return ok(undefined);
      });
      const details = await transactions().findDetails(created.id);
      expect(details?.transaction).toMatchObject({
        id: created.id,
        reference: created.reference,
        status: 'PENDING',
        amounts: created.amounts,
        cardBrand: 'VISA',
        cardLast4: '4242',
        installments: 3,
        gatewayTransactionId: null,
        paymentProvider: 'acquirer',
        needsReview: false,
        finalizedAt: null,
      });
      expect(details?.items).toEqual([
        {
          item: { ...created.items[0], transactionId: created.id },
          product,
          assignedCopies: [1, 3],
        },
      ]);
      expect(details?.customer.fullName).toBe('Laura Gómez');
      expect(details?.delivery).toMatchObject({
        transactionId: created.id,
        cityCode: 'BOG',
        status: 'PENDING',
        cancelReason: null,
        addressDetail: 'Apto 401',
      });
      expect(await transactions().findDetails(randomUUID())).toBeNull();
    });

    it('stores every item: findDetails orders them by product name, findItems by product id', async () => {
      await handle.close();
      const [lowId, highId] = [randomUUID(), randomUUID()].sort();
      const zumo = buildProduct({ id: lowId, name: 'Zumo lunar', stock: 4, nextCopyNumber: 2 });
      const avena = buildProduct({ id: highId, name: 'Avena cósmica', priceInCents: 7500000 });
      handle = await makeCheckout([zumo, avena]);
      const avenaItem = buildNewTransactionItem(avena.id, {
        quantity: 1,
        unitPriceInCents: 7500000,
      });
      const zumoItem = buildNewTransactionItem(zumo.id, { quantity: 3 });
      const created = await seedTransaction(handle.unitOfWork, zumo.id, {
        items: [zumoItem, avenaItem],
      });
      await run(async (repos) => {
        await repos.inventory.insertAssignedCopies(zumoItem.id, zumo.id, [3, 2, 4]);
        await repos.inventory.insertAssignedCopies(avenaItem.id, avena.id, [1]);
        return ok(undefined);
      });

      const details = await transactions().findDetails(created.id);
      expect(details?.transaction.amounts).toEqual({
        subtotalInCents: 34500000,
        baseFeeInCents: 300000,
        deliveryFeeInCents: 800000,
        totalInCents: 35600000,
      });
      expect(details?.items).toEqual([
        {
          item: { ...avenaItem, transactionId: created.id },
          product: avena,
          assignedCopies: [1],
        },
        {
          item: { ...zumoItem, transactionId: created.id },
          product: zumo,
          assignedCopies: [2, 3, 4],
        },
      ]);
      expect(await transactions().findItems(created.id)).toEqual([
        { ...zumoItem, transactionId: created.id },
        { ...avenaItem, transactionId: created.id },
      ]);
      expect(await transactions().findItems(randomUUID())).toEqual([]);
    });

    it('finds a transaction by idempotency key and by reference', async () => {
      const created = await seed();
      expect((await transactions().findByIdempotencyKey(created.idempotencyKey))?.id).toBe(
        created.id,
      );
      expect((await transactions().findByReference(created.reference))?.id).toBe(created.id);
      expect(await transactions().findByIdempotencyKey(randomUUID())).toBeNull();
      expect(await transactions().findByReference('nope')).toBeNull();
    });

    it('nextReferenceNumber increases on every call', async () => {
      const result = await run(async (repos) =>
        ok([
          await repos.transactions.nextReferenceNumber(),
          await repos.transactions.nextReferenceNumber(),
        ]),
      );
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(typeof result.value[0]).toBe('number');
      expect(result.value[1]).toBe(result.value[0] + 1);
    });

    it('listPendingCreatedBefore respects the cutoff and limit', async () => {
      const at = (minute: number) => new Date(Date.UTC(2026, 11, 13, 10, minute));
      const first = await seed({ createdAt: at(0) });
      const second = await seed({ createdAt: at(5) });
      await seed({ createdAt: at(20) });
      const approved = await seed({ createdAt: at(1) });
      await run(async (repos) =>
        ok(
          await repos.transactions.update(
            approved.id,
            [TransactionStatus.Pending],
            { status: TransactionStatus.Approved },
            NOW,
          ),
        ),
      );
      const all = await transactions().listPendingCreatedBefore(at(10), 10);
      expect(all.map((t) => t.id)).toEqual([first.id, second.id]);
      const limited = await transactions().listPendingCreatedBefore(at(10), 1);
      expect(limited.map((t) => t.id)).toEqual([first.id]);
    });
  });
}
