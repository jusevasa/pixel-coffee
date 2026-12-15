import { fakeApi } from '@tests/support/factories/api.fake';
import { aProduct } from '@tests/support/factories/product.factory';
import { aStore } from '@tests/support/factories/store.factory';
import { describe, expect, it, vi } from 'vitest';
import { toProductFilters } from '@/domain/search/home-query';
import { RequestAbortedError } from '@/services/api/request-aborted.error';

const QUERY = { q: 'tinto', availability: 'low' as const, maxPriceInCents: null };

describe('search module', () => {
  it('run stores the query and results and searches with the filters', async () => {
    const searchProducts = vi.fn().mockResolvedValue([aProduct()]);
    const { store } = aStore({ api: fakeApi({ searchProducts }) });
    await store.dispatch('search/run', { query: QUERY });
    expect(searchProducts).toHaveBeenCalledWith(toProductFilters(QUERY), { signal: undefined });
    expect(store.state.search.query).toEqual(QUERY);
    expect(store.state.search.results).toHaveLength(1);
    expect(store.state.search.status).toBe('ready');
  });

  it('keeps the previous results while the next search is pending', async () => {
    let release: (value: unknown[]) => void = () => undefined;
    const searchProducts = vi
      .fn()
      .mockResolvedValueOnce([aProduct()])
      .mockReturnValueOnce(new Promise((resolve) => (release = resolve)));
    const { store } = aStore({ api: fakeApi({ searchProducts }) });
    await store.dispatch('search/run', { query: QUERY });
    const pending = store.dispatch('search/run', { query: { ...QUERY, q: 'moka' } });
    expect(store.state.search.status).toBe('loading');
    expect(store.state.search.results).toHaveLength(1);
    release([]);
    await pending;
    expect(store.state.search.results).toEqual([]);
  });

  it('reports a failure in Spanish', async () => {
    const searchProducts = vi.fn().mockRejectedValue(new Error('x'));
    const { store } = aStore({ api: fakeApi({ searchProducts }) });
    await store.dispatch('search/run', { query: QUERY });
    expect(store.state.search.status).toBe('error');
    expect(store.state.search.error).toBe('No pudimos buscar las obras. Intenta de nuevo.');
  });

  it('ignores an aborted request', async () => {
    const searchProducts = vi.fn().mockRejectedValue(new RequestAbortedError());
    const { store } = aStore({ api: fakeApi({ searchProducts }) });
    await store.dispatch('search/run', { query: QUERY });
    expect(store.state.search.error).toBeNull();
  });

  it('reset returns the initial state', async () => {
    const { store } = aStore();
    await store.dispatch('search/run', { query: QUERY });
    await store.dispatch('search/reset');
    expect(store.state.search).toEqual({
      query: null,
      results: null,
      status: 'idle',
      error: null,
    });
  });
});
