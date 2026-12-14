import { fakeApi } from '@tests/support/factories/api.fake';
import { anApiError } from '@tests/support/factories/api-error.factory';
import { aProduct } from '@tests/support/factories/product.factory';
import { aStore } from '@tests/support/factories/store.factory';
import { describe, expect, it, vi } from 'vitest';

describe('catalog module', () => {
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
    await store.dispatch('catalog/fetchProduct', 'aurora');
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
    await store.dispatch('catalog/fetchProduct', 'otra');
    expect(store.state.catalog.products).toEqual([other]);
    await store.dispatch('catalog/fetchProduct', 'otra');
    expect(store.state.catalog.error).toBe('No pudimos cargar la obra');
  });

  it('applyStock updates both list and current', async () => {
    const { store } = aStore();
    await store.dispatch('catalog/fetchProducts');
    await store.dispatch('catalog/fetchProduct', 'aurora');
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
    await store.dispatch('catalog/fetchProduct', 'x');
    expect(store.state.catalog.notFound).toBe(true);
    await store.dispatch('catalog/fetchProduct', 'x');
    expect(store.state.catalog.notFound).toBe(false);
    await store.dispatch('catalog/fetchProduct', 'x');
    expect(store.state.catalog.notFound).toBe(true);
    await store.dispatch('catalog/fetchProduct', 'aurora');
    expect(store.state.catalog.notFound).toBe(false);
  });
});
