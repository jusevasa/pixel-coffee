import { aProduct } from '@tests/support/factories/product.factory';
import { aStore } from '@tests/support/factories/store.factory';
import { describe, expect, it } from 'vitest';
import type { Product } from '@/services/types/product';

function storeWith(products: Product[], listed = true) {
  const ctx = aStore();
  if (listed) ctx.store.commit('catalog/SET_PRODUCTS', products);
  else ctx.store.commit('catalog/UPSERT_PRODUCT', products[0]);
  return ctx.store;
}

describe('cart module', () => {
  it('adds up to the cap and reports capped', async () => {
    const store = storeWith([aProduct({ id: 'a', stock: 10 })]);
    expect(await store.dispatch('cart/add', { productId: 'a', quantity: 2 })).toBe('added');
    expect(await store.dispatch('cart/add', { productId: 'a', quantity: 4 })).toBe('capped');
    expect(store.state.cart.items).toEqual([{ productId: 'a', quantity: 5 }]);
  });

  it('caps at stock when stock is below five', async () => {
    const store = storeWith([aProduct({ id: 'a', stock: 3 })]);
    expect(store.getters['cart/capFor']('a')).toBe(3);
    expect(await store.dispatch('cart/add', { productId: 'a', quantity: 4 })).toBe('capped');
    expect(store.state.cart.items).toEqual([{ productId: 'a', quantity: 3 }]);
  });

  it('treats an unknown product as cap 0 and changes nothing', async () => {
    const store = storeWith([aProduct({ id: 'a' })]);
    expect(await store.dispatch('cart/add', { productId: 'zzz', quantity: 1 })).toBe('capped');
    expect(store.state.cart.items).toEqual([]);
  });

  it('refuses an 11th work', async () => {
    const products = Array.from({ length: 11 }, (_, index) => aProduct({ id: `p${index}` }));
    const store = storeWith(products);
    for (const product of products.slice(0, 10)) {
      await store.dispatch('cart/add', { productId: product.id, quantity: 1 });
    }
    expect(await store.dispatch('cart/add', { productId: 'p10', quantity: 1 })).toBe('full');
    expect(store.state.cart.items).toHaveLength(10);
    expect(await store.dispatch('cart/add', { productId: 'p0', quantity: 1 })).toBe('added');
  });

  it('setQuantity clamps between 1 and the cap, remove and clear empty the cart', async () => {
    const store = storeWith([aProduct({ id: 'a', stock: 4 }), aProduct({ id: 'b' })]);
    await store.dispatch('cart/add', { productId: 'a', quantity: 1 });
    await store.dispatch('cart/add', { productId: 'b', quantity: 1 });
    await store.dispatch('cart/setQuantity', { productId: 'a', quantity: 9 });
    expect(store.state.cart.items[0]).toEqual({ productId: 'a', quantity: 4 });
    await store.dispatch('cart/setQuantity', { productId: 'a', quantity: 1 });
    expect(store.state.cart.items[0]).toEqual({ productId: 'a', quantity: 1 });
    await store.dispatch('cart/setQuantity', { productId: 'a', quantity: 0 });
    expect(store.state.cart.items[0]).toEqual({ productId: 'a', quantity: 1 });
    await store.dispatch('cart/remove', 'a');
    expect(store.state.cart.items).toEqual([{ productId: 'b', quantity: 1 }]);
    await store.dispatch('cart/clear');
    expect(store.getters['cart/isEmpty']).toBe(true);
    expect(store.state.cart.changedAt).toBeNull();
  });

  it('only clears while a payment attempt is unanswered', async () => {
    const store = storeWith([aProduct({ id: 'a', stock: 4 }), aProduct({ id: 'b' })]);
    await store.dispatch('cart/add', { productId: 'a', quantity: 3 });
    await store.dispatch('cart/add', { productId: 'b', quantity: 1 });
    const before = store.state.cart.items;
    store.commit('payment/SET_PAY_ATTEMPTED', true);
    expect(await store.dispatch('cart/add', { productId: 'a', quantity: 1 })).toBe('capped');
    expect(await store.dispatch('cart/add', { productId: 'c', quantity: 1 })).toBe('capped');
    await store.dispatch('cart/setQuantity', { productId: 'a', quantity: 1 });
    await store.dispatch('cart/remove', 'b');
    store.commit('catalog/SET_STOCK', { productId: 'a', stock: 0 });
    expect(await store.dispatch('cart/reconcile')).toBeNull();
    expect(
      await store.dispatch('cart/applyShortages', [{ productId: 'b', requested: 1, available: 0 }]),
    ).toBeNull();
    expect(store.state.cart.items).toBe(before);
    await store.dispatch('cart/clear');
    expect(store.state.cart.items).toEqual([]);
  });

  it('empty hands back the works it removed and restore puts them back', async () => {
    const store = storeWith([aProduct({ id: 'a' }), aProduct({ id: 'b' })]);
    await store.dispatch('cart/add', { productId: 'a', quantity: 2 });
    await store.dispatch('cart/add', { productId: 'b', quantity: 1 });
    const removed = await store.dispatch('cart/empty');
    expect(removed).toEqual([
      { productId: 'a', quantity: 2 },
      { productId: 'b', quantity: 1 },
    ]);
    expect(store.state.cart.items).toEqual([]);
    expect(store.state.cart.changedAt).not.toBeNull();
    await store.dispatch('cart/restore', removed);
    expect(store.state.cart.items).toEqual(removed);
  });

  it('restore keeps what was added after emptying and respects the stock of today', async () => {
    const store = storeWith([aProduct({ id: 'a', stock: 10 }), aProduct({ id: 'b' })]);
    await store.dispatch('cart/add', { productId: 'a', quantity: 4 });
    const removed = await store.dispatch('cart/empty');
    await store.dispatch('cart/add', { productId: 'b', quantity: 1 });
    await store.dispatch('cart/restore', removed);
    expect(store.state.cart.items).toEqual([{ productId: 'b', quantity: 1 }]);
    await store.dispatch('cart/empty');
    store.commit('catalog/SET_STOCK', { productId: 'a', stock: 2 });
    await store.dispatch('cart/restore', removed);
    expect(store.state.cart.items).toEqual([{ productId: 'a', quantity: 2 }]);
  });

  it('empty and restore change nothing while a payment attempt is unanswered', async () => {
    const store = storeWith([aProduct({ id: 'a' })]);
    await store.dispatch('cart/add', { productId: 'a', quantity: 1 });
    store.commit('payment/SET_PAY_ATTEMPTED', true);
    expect(await store.dispatch('cart/empty')).toEqual([]);
    expect(store.state.cart.items).toEqual([{ productId: 'a', quantity: 1 }]);
    store.commit('cart/SET_ITEMS', []);
    await store.dispatch('cart/restore', [{ productId: 'a', quantity: 1 }]);
    expect(store.state.cart.items).toEqual([]);
  });

  it('exposes lines, totals and order items, skipping unknown products', async () => {
    const store = storeWith([
      aProduct({ id: 'a', priceInCents: 100 }),
      aProduct({ id: 'b', priceInCents: 250 }),
    ]);
    await store.dispatch('cart/add', { productId: 'a', quantity: 2 });
    await store.dispatch('cart/add', { productId: 'b', quantity: 1 });
    store.commit('cart/SET_ITEMS', [...store.state.cart.items, { productId: 'zzz', quantity: 1 }]);
    expect(
      store.getters['cart/lines'].map((line: { subtotalInCents: number }) => line.subtotalInCents),
    ).toEqual([200, 250]);
    expect(store.getters['cart/totalCopies']).toBe(4);
    expect(store.getters['cart/subtotalInCents']).toBe(450);
    expect(store.getters['cart/orderItems']).toHaveLength(3);
    expect(store.state.cart.changedAt).toBe('2026-12-14T12:00:00.000Z');
  });

  it('reconcile removes sold-out works and lowers quantities above stock', async () => {
    const store = storeWith([
      aProduct({ id: 'a', name: 'Tinto espacial', stock: 5 }),
      aProduct({ id: 'b', name: 'Moka cohete', stock: 5 }),
    ]);
    await store.dispatch('cart/add', { productId: 'a', quantity: 1 });
    await store.dispatch('cart/add', { productId: 'b', quantity: 4 });
    store.commit('catalog/SET_STOCK', { productId: 'a', stock: 0 });
    store.commit('catalog/SET_STOCK', { productId: 'b', stock: 2 });
    const notice = await store.dispatch('cart/reconcile');
    expect(notice).toBe(
      'Ajustamos tu carrito: Tinto espacial se agotó. Moka cohete bajó a 2 copias.',
    );
    expect(store.state.cart.items).toEqual([{ productId: 'b', quantity: 2 }]);
  });

  it('reconcile does nothing before the catalog is listed or without changes', async () => {
    const store = storeWith([aProduct({ id: 'a' })], false);
    store.commit('cart/SET_ITEMS', [{ productId: 'a', quantity: 1 }]);
    expect(await store.dispatch('cart/reconcile')).toBeNull();
    expect(store.state.cart.items).toEqual([{ productId: 'a', quantity: 1 }]);
    store.commit('catalog/SET_PRODUCTS', [aProduct({ id: 'a' })]);
    expect(await store.dispatch('cart/reconcile')).toBeNull();
  });

  it('applyShortages removes a work with nothing available', async () => {
    const store = storeWith([aProduct({ id: 'a', name: 'Aurora' })]);
    await store.dispatch('cart/add', { productId: 'a', quantity: 2 });
    const notice = await store.dispatch('cart/applyShortages', [
      { productId: 'a', requested: 2, available: 0 },
    ]);
    expect(notice).toBe('Ajustamos tu carrito: Aurora se agotó.');
    expect(store.state.cart.items).toEqual([]);
  });

  it('applyShortages returns null when nothing changes', async () => {
    const store = storeWith([aProduct({ id: 'a' })]);
    await store.dispatch('cart/add', { productId: 'a', quantity: 2 });
    expect(await store.dispatch('cart/applyShortages', [])).toBeNull();
  });

  it('reconcile announces a work missing from the catalog', async () => {
    const store = storeWith([aProduct({ id: 'a' })]);
    store.commit('cart/SET_ITEMS', [{ productId: 'zzz', quantity: 1 }]);
    expect(await store.dispatch('cart/reconcile')).toBe('Ajustamos tu carrito: Una obra se agotó.');
    expect(store.state.cart.items).toEqual([]);
  });

  it('add and setQuantity ignore quantities that are not integers from 1', async () => {
    const store = storeWith([aProduct({ id: 'a', stock: 5 })]);
    for (const quantity of [0, -1, 1.5, Number.NaN]) {
      expect(await store.dispatch('cart/add', { productId: 'a', quantity })).toBe('capped');
    }
    expect(store.state.cart.items).toEqual([]);
    await store.dispatch('cart/add', { productId: 'a', quantity: 2 });
    for (const quantity of [1.5, Number.NaN]) {
      await store.dispatch('cart/setQuantity', { productId: 'a', quantity });
    }
    expect(store.state.cart.items).toEqual([{ productId: 'a', quantity: 2 }]);
  });
});
