import { randomUUID } from 'node:crypto';
import { ProductRecord } from '@/modules/catalog/domain/product';
import {
  CheckoutStore,
  CheckoutTx,
  NewDelivery,
  NewTransaction,
} from '@/modules/checkout/application/checkout-store.port';
import { AppError } from '@/shared/app-error.types';
import { AppErrors } from '@/shared/app-errors';
import { err, ok } from '@/shared/result';
import { Result } from '@/shared/result.types';

export interface StoreHandle {
  store: CheckoutStore;
  close: () => Promise<void>;
}

export type MakeStore = (products: ProductRecord[]) => Promise<StoreHandle>;

export function buildProduct(overrides: Partial<ProductRecord> = {}): ProductRecord {
  return {
    id: randomUUID(),
    slug: `slug-${randomUUID().slice(0, 8)}`,
    name: 'Tinto espacial',
    description: 'Una taza que flota',
    imagePath: 'products/tinto.v1.webp',
    priceInCents: 9000000,
    editionSize: 10,
    stock: 3,
    nextCopyNumber: 1,
    ...overrides,
  };
}

export function buildNewTransaction(
  customerId: string,
  productId: string,
  overrides: Partial<NewTransaction> = {},
): NewTransaction {
  return {
    id: randomUUID(),
    reference: `PXL-${randomUUID().slice(0, 8)}`,
    idempotencyKey: randomUUID(),
    requestFingerprint: 'a'.repeat(64),
    customerId,
    productId,
    quantity: 2,
    amounts: {
      unitPriceInCents: 9000000,
      subtotalInCents: 18000000,
      baseFeeInCents: 300000,
      deliveryFeeInCents: 800000,
      totalInCents: 19100000,
    },
    cardBrand: 'VISA',
    cardLast4: '4242',
    installments: 3,
    reservationExpiresAt: new Date('2026-12-13T10:15:00.000Z'),
    createdAt: new Date('2026-12-13T10:00:00.000Z'),
    ...overrides,
  };
}

export function buildNewDelivery(transactionId: string): NewDelivery {
  return {
    id: randomUUID(),
    transactionId,
    recipientName: 'Laura Gómez',
    phone: '3001234567',
    cityCode: 'BOG',
    addressLine: 'Calle 1 # 2-3',
    addressDetail: 'Apto 401',
    feeInCents: 800000,
  };
}

export const NOW = new Date('2026-12-13T10:00:00.000Z');

export async function seedTransaction(
  store: CheckoutStore,
  productId: string,
  overrides: Partial<NewTransaction> = {},
): Promise<NewTransaction> {
  let created!: NewTransaction;
  const result = await store.inTransaction(async (tx) => {
    const customer = await tx.upsertCustomer(
      {
        email: `c-${randomUUID().slice(0, 8)}@correo.com`,
        fullName: 'Laura Gómez',
        phone: '3001234567',
      },
      NOW,
    );
    created = buildNewTransaction(customer.id, productId, overrides);
    await tx.insertTransaction(created);
    await tx.insertDelivery(buildNewDelivery(created.id), NOW);
    return ok(undefined);
  });
  expect(result.ok).toBe(true);
  return created;
}

export async function readStock(store: CheckoutStore, productId: string): Promise<number> {
  const result = await store.inTransaction(async (tx) => {
    const product = await tx.lockProduct(productId);
    return ok(product?.stock ?? -1);
  });
  if (!result.ok) throw new Error('readStock failed');
  return result.value;
}

export function describeStoreContract(name: string, makeStore: MakeStore): void {
  describe(`${name} contract`, () => {
    let handle: StoreHandle;
    let store: CheckoutStore;
    let product: ProductRecord;

    beforeEach(async () => {
      product = buildProduct();
      handle = await makeStore([product]);
      store = handle.store;
    });

    afterEach(async () => {
      await handle.close();
    });

    const inTx = <T>(work: (tx: CheckoutTx) => Promise<Result<T, AppError>>) =>
      store.inTransaction(work);

    it('reserveStock succeeds while stock is enough and fails at zero', async () => {
      await handle.close();
      product = buildProduct({ stock: 1 });
      handle = await makeStore([product]);
      store = handle.store;
      const first = await inTx(async (tx) => ok(await tx.reserveStock(product.id, 1)));
      const second = await inTx(async (tx) => ok(await tx.reserveStock(product.id, 1)));
      expect(first).toEqual(ok(true));
      expect(second).toEqual(ok(false));
      expect(await readStock(store, product.id)).toBe(0);
    });

    it('updateTransaction only changes rows in an allowed status', async () => {
      const created = await seedTransaction(store, product.id);
      const approved = await inTx(async (tx) =>
        ok(await tx.updateTransaction(created.id, ['PENDING'], { status: 'APPROVED' }, NOW)),
      );
      expect(approved.ok && approved.value?.status).toBe('APPROVED');
      const declined = await inTx(async (tx) =>
        ok(await tx.updateTransaction(created.id, ['PENDING'], { status: 'DECLINED' }, NOW)),
      );
      expect(declined).toEqual(ok(null));
      expect((await store.findByReference(created.reference))?.status).toBe('APPROVED');
    });

    it('updateTransaction returns null for an empty from list', async () => {
      const created = await seedTransaction(store, product.id);
      const result = await inTx(async (tx) =>
        ok(await tx.updateTransaction(created.id, [], { status: 'APPROVED' }, NOW)),
      );
      expect(result).toEqual(ok(null));
      expect((await store.findByReference(created.reference))?.status).toBe('PENDING');
    });

    it('updateTransaction sets updated_at from the given clock and applies the patch', async () => {
      const created = await seedTransaction(store, product.id);
      const later = new Date('2026-12-13T11:30:00.000Z');
      const result = await inTx(async (tx) =>
        ok(
          await tx.updateTransaction(
            created.id,
            ['PENDING'],
            {
              status: 'APPROVED',
              wompiTransactionId: 'wompi-1',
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
        wompiTransactionId: 'wompi-1',
        statusMessage: 'ok',
        needsReview: true,
        finalizedAt: later,
        updatedAt: later,
      });
    });

    it('duplicate idempotency key returns Conflict DUPLICATE_IDEMPOTENCY_KEY', async () => {
      const created = await seedTransaction(store, product.id);
      const result = await inTx(async (tx) => {
        const customer = await tx.upsertCustomer(
          { email: 'otro@correo.com', fullName: 'Otro Nombre', phone: '3001234567' },
          NOW,
        );
        await tx.insertTransaction(
          buildNewTransaction(customer.id, product.id, { idempotencyKey: created.idempotencyKey }),
        );
        return ok(undefined);
      });
      expect(result).toEqual(err(AppErrors.conflict('DUPLICATE_IDEMPOTENCY_KEY')));
    });

    it('upsert_customer_is_case_insensitive', async () => {
      const result = await inTx(async (tx) => {
        const first = await tx.upsertCustomer(
          { email: 'Laura@Correo.com', fullName: 'Laura Uno', phone: '3001111111' },
          NOW,
        );
        const second = await tx.upsertCustomer(
          { email: 'laura@correo.com', fullName: 'Laura Dos', phone: '3002222222' },
          NOW,
        );
        return ok({ first, second });
      });
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.value.second.id).toBe(result.value.first.id);
      expect(result.value.second.fullName).toBe('Laura Dos');
      expect(result.value.second.phone).toBe('3002222222');
    });

    it('store_returns_amounts_and_stock_as_numbers', async () => {
      const created = await seedTransaction(store, product.id);
      const details = await store.findDetails(created.id);
      expect(typeof details?.transaction.amounts.totalInCents).toBe('number');
      expect(typeof details?.delivery.feeInCents).toBe('number');
      expect(typeof details?.product.stock).toBe('number');
      expect(typeof details?.product.priceInCents).toBe('number');
    });

    it('findDetails joins product, customer, delivery and copies', async () => {
      const created = await seedTransaction(store, product.id);
      await inTx(async (tx) => {
        await tx.insertAssignedCopies(created.id, product.id, [3, 1]);
        return ok(undefined);
      });
      const details = await store.findDetails(created.id);
      expect(details?.transaction).toMatchObject({
        id: created.id,
        reference: created.reference,
        status: 'PENDING',
        quantity: 2,
        cardBrand: 'VISA',
        cardLast4: '4242',
        installments: 3,
        wompiTransactionId: null,
        needsReview: false,
        finalizedAt: null,
      });
      expect(details?.product.id).toBe(product.id);
      expect(details?.customer.fullName).toBe('Laura Gómez');
      expect(details?.delivery).toMatchObject({
        transactionId: created.id,
        cityCode: 'BOG',
        status: 'PENDING',
        cancelReason: null,
        addressDetail: 'Apto 401',
      });
      expect(details?.assignedCopies).toEqual([1, 3]);
      expect(await store.findDetails(randomUUID())).toBeNull();
    });

    it('setDeliveryStatus stores the cancel reason', async () => {
      const created = await seedTransaction(store, product.id);
      await inTx(async (tx) => {
        await tx.setDeliveryStatus(created.id, 'CANCELLED', NOW, 'OUT_OF_STOCK_AFTER_PAYMENT');
        return ok(undefined);
      });
      const details = await store.findDetails(created.id);
      expect(details?.delivery).toMatchObject({
        status: 'CANCELLED',
        cancelReason: 'OUT_OF_STOCK_AFTER_PAYMENT',
      });
    });

    it('finds a transaction by idempotency key and by reference', async () => {
      const created = await seedTransaction(store, product.id);
      expect((await store.findByIdempotencyKey(created.idempotencyKey))?.id).toBe(created.id);
      expect((await store.findByReference(created.reference))?.id).toBe(created.id);
      expect(await store.findByIdempotencyKey(randomUUID())).toBeNull();
      expect(await store.findByReference('nope')).toBeNull();
    });

    it('releaseStock, lockProduct and advanceNextCopyNumber update the product row', async () => {
      await inTx(async (tx) => {
        await tx.reserveStock(product.id, 3);
        await tx.releaseStock(product.id, 2);
        await tx.advanceNextCopyNumber(product.id, 2);
        return ok(undefined);
      });
      const result = await inTx(async (tx) => ok(await tx.lockProduct(product.id)));
      expect(result.ok && result.value).toMatchObject({ stock: 2, nextCopyNumber: 3 });
      const missing = await inTx(async (tx) => ok(await tx.lockProduct(randomUUID())));
      expect(missing).toEqual(ok(null));
    });

    it('nextReferenceNumber increases on every call', async () => {
      const result = await inTx(async (tx) =>
        ok([await tx.nextReferenceNumber(), await tx.nextReferenceNumber()]),
      );
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(typeof result.value[0]).toBe('number');
      expect(result.value[1]).toBe(result.value[0] + 1);
    });

    it('listPendingCreatedBefore respects the cutoff and limit', async () => {
      const at = (minute: number) => new Date(Date.UTC(2026, 11, 13, 10, minute));
      const first = await seedTransaction(store, product.id, { createdAt: at(0) });
      const second = await seedTransaction(store, product.id, { createdAt: at(5) });
      await seedTransaction(store, product.id, { createdAt: at(20) });
      const approved = await seedTransaction(store, product.id, { createdAt: at(1) });
      await inTx(async (tx) =>
        ok(await tx.updateTransaction(approved.id, ['PENDING'], { status: 'APPROVED' }, NOW)),
      );
      const all = await store.listPendingCreatedBefore(at(10), 10);
      expect(all.map((t) => t.id)).toEqual([first.id, second.id]);
      const limited = await store.listPendingCreatedBefore(at(10), 1);
      expect(limited.map((t) => t.id)).toEqual([first.id]);
    });

    it('a returned err rolls back everything done inside', async () => {
      const result = await inTx(async (tx) => {
        await tx.reserveStock(product.id, 1);
        return err(AppErrors.outOfStock());
      });
      expect(result).toEqual(err(AppErrors.outOfStock()));
      expect(await readStock(store, product.id)).toBe(3);
    });

    it('a thrown exception is rethrown and rolls back', async () => {
      await expect(
        inTx(async (tx) => {
          await tx.reserveStock(product.id, 1);
          throw new Error('boom');
        }),
      ).rejects.toThrow('boom');
      expect(await readStock(store, product.id)).toBe(3);
    });
  });
}
