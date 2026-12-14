import { buildProduct } from '@test/support/product.factory';
import { describeStoreContract } from '@test/support/store-contract';
import { AppErrors } from '@/shared/app-errors';
import { err, ok } from '@/shared/result';
import { FakeCheckoutStore } from './fake-checkout-store';

describeStoreContract('FakeCheckoutStore', (products) =>
  Promise.resolve({
    store: new FakeCheckoutStore(products),
    close: () => Promise.resolve(),
  }),
);

describe('FakeCheckoutStore isolation', () => {
  it('rollback restores state in place so earlier Map references stay valid', async () => {
    const product = buildProduct({ stock: 3 });
    const store = new FakeCheckoutStore([product]);
    const productsRef = store.products;
    const transactionsRef = store.transactions;
    await store.inTransaction(async (tx) => {
      await tx.reserveStock(product.id, 2);
      return err(AppErrors.outOfStock());
    });
    expect(store.products).toBe(productsRef);
    expect(store.transactions).toBe(transactionsRef);
    expect(productsRef.get(product.id)?.stock).toBe(3);
  });

  it('overlapping transactions do not undo each other when one fails', async () => {
    const product = buildProduct({ stock: 5 });
    const store = new FakeCheckoutStore([product]);
    const failing = store.inTransaction(async (tx) => {
      await tx.reserveStock(product.id, 1);
      await new Promise((resolve) => setTimeout(resolve, 20));
      return err(AppErrors.outOfStock());
    });
    const committing = store.inTransaction(async (tx) => {
      await tx.reserveStock(product.id, 2);
      return ok(undefined);
    });
    const [first, second] = await Promise.all([failing, committing]);
    expect(first.ok).toBe(false);
    expect(second.ok).toBe(true);
    expect(store.products.get(product.id)?.stock).toBe(3);
  });
});
