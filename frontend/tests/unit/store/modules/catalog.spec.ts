import { fakeApi } from '@tests/support/factories/api.fake';
import { anApiError } from '@tests/support/factories/api-error.factory';
import { aProduct } from '@tests/support/factories/product.factory';
import { aStore } from '@tests/support/factories/store.factory';
import { describe, expect, it, vi } from 'vitest';
import { RequestAbortedError } from '@/services/api/request-aborted.error';

describe('catalog module', () => {
  it('listed starts false, turns true after fetchProducts and stays false after fetchProduct', async () => {
    const first = aStore().store;
    expect(first.state.catalog.listed).toBe(false);
    await first.dispatch('catalog/fetchProduct', { slug: 'aurora' });
    expect(first.state.catalog.listed).toBe(false);
    const second = aStore().store;
    await second.dispatch('catalog/fetchProducts');
    expect(second.state.catalog.listed).toBe(true);
  });

  it('fetchProducts loads the list and sets ready', async () => {
    const { store } = aStore();
    await store.dispatch('catalog/fetchProducts');
    expect(store.state.catalog.products).toHaveLength(1);
    expect(store.state.catalog.status).toBe('ready');
  });

  it('fetchProducts sets error with a Spanish message on failure', async () => {
    const api = fakeApi({ listProducts: vi.fn().mockRejectedValue(new Error('x')) });
    const { store } = aStore({ api });
    await store.dispatch('catalog/fetchProducts');
    expect(store.state.catalog.status).toBe('error');
    expect(store.state.catalog.error).toBe('No pudimos cargar la colección');
  });

  it('fetchProduct replaces the product in the list and sets current', async () => {
    const updated = aProduct({ stock: 1 });
    const api = fakeApi({ getProduct: vi.fn().mockResolvedValue(updated) });
    const { store } = aStore({ api });
    await store.dispatch('catalog/fetchProducts');
    await store.dispatch('catalog/fetchProduct', { slug: 'aurora' });
    expect(store.state.catalog.products).toEqual([updated]);
    expect(store.state.catalog.current).toEqual(updated);
    expect(store.getters['catalog/productBySlug']('aurora')).toEqual(updated);
  });

  it('fetchProduct appends an unknown product and reports failures', async () => {
    const other = aProduct({ id: 'p2', slug: 'otra' });
    const api = fakeApi({
      getProduct: vi.fn().mockResolvedValueOnce(other).mockRejectedValueOnce(new Error('x')),
    });
    const { store } = aStore({ api });
    await store.dispatch('catalog/fetchProduct', { slug: 'otra' });
    expect(store.state.catalog.products).toEqual([other]);
    await store.dispatch('catalog/fetchProduct', { slug: 'otra' });
    expect(store.state.catalog.error).toBe('No pudimos cargar la obra');
  });

  it('applyStock updates both list and current', async () => {
    const { store } = aStore();
    await store.dispatch('catalog/fetchProducts');
    await store.dispatch('catalog/fetchProduct', { slug: 'aurora' });
    await store.dispatch('catalog/applyStock', { productId: 'p1', stock: 0 });
    expect(store.state.catalog.products[0]?.stock).toBe(0);
    expect(store.state.catalog.current?.stock).toBe(0);
  });

  it('exposes cities and base fee once delivery options are loaded', async () => {
    const { store } = aStore();
    expect(store.getters['catalog/cities']).toEqual([]);
    expect(store.getters['catalog/baseFeeInCents']).toBe(0);
    await store.dispatch('catalog/fetchDeliveryOptions');
    expect(store.getters['catalog/cities']).toHaveLength(2);
    expect(store.getters['catalog/baseFeeInCents']).toBe(500000);
  });

  it('flags notFound only for a 404 and clears it on success', async () => {
    const getProduct = vi
      .fn()
      .mockRejectedValueOnce(anApiError(404, 'NOT_FOUND'))
      .mockRejectedValueOnce(anApiError(500, 'X'))
      .mockRejectedValueOnce(anApiError(404, 'NOT_FOUND'))
      .mockResolvedValueOnce(aProduct());
    const { store } = aStore({ api: fakeApi({ getProduct }) });
    await store.dispatch('catalog/fetchProduct', { slug: 'x' });
    expect(store.state.catalog.notFound).toBe(true);
    await store.dispatch('catalog/fetchProduct', { slug: 'x' });
    expect(store.state.catalog.notFound).toBe(false);
    await store.dispatch('catalog/fetchProduct', { slug: 'x' });
    expect(store.state.catalog.notFound).toBe(true);
    await store.dispatch('catalog/fetchProduct', { slug: 'aurora' });
    expect(store.state.catalog.notFound).toBe(false);
  });

  describe('cancellation', () => {
    it('an aborted fetchProducts leaves the newer call state untouched', async () => {
      const first = new AbortController();
      let rejectFirst: (reason: unknown) => void = () => {};
      let resolveSecond: (value: unknown) => void = () => {};
      const listProducts = vi
        .fn()
        .mockImplementationOnce(() => new Promise((_resolve, reject) => (rejectFirst = reject)))
        .mockImplementationOnce(() => new Promise((resolve) => (resolveSecond = resolve)));
      const { store } = aStore({ api: fakeApi({ listProducts }) });
      const a = store.dispatch('catalog/fetchProducts', { signal: first.signal });
      const b = store.dispatch('catalog/fetchProducts');
      first.abort();
      const products = [aProduct({ slug: 'b' })];
      resolveSecond(products);
      await b;
      rejectFirst(new RequestAbortedError());
      await a;
      expect(store.state.catalog.products).toEqual(products);
      expect(store.state.catalog.status).toBe('ready');
      expect(store.state.catalog.error).toBeNull();
      expect(listProducts.mock.calls[0][0]).toEqual({ signal: first.signal });
    });

    it('an aborted fetchProduct sets neither notFound nor error', async () => {
      const getProduct = vi.fn().mockRejectedValue(new RequestAbortedError());
      const { store } = aStore({ api: fakeApi({ getProduct }) });
      const controller = new AbortController();
      await store.dispatch('catalog/fetchProduct', { slug: 'x', signal: controller.signal });
      expect(getProduct).toHaveBeenCalledWith('x', { signal: controller.signal });
      expect(store.state.catalog.notFound).toBe(false);
      expect(store.state.catalog.error).toBeNull();
    });

    it('an aborted fetchDeliveryOptions resolves without committing', async () => {
      const getDeliveryOptions = vi.fn().mockRejectedValue(new RequestAbortedError());
      const { store } = aStore({ api: fakeApi({ getDeliveryOptions }) });
      await expect(store.dispatch('catalog/fetchDeliveryOptions')).resolves.toBeUndefined();
      expect(store.state.catalog.delivery).toBeNull();
    });
  });
});
