import { aProduct } from '@tests/support/factories/product.factory';
import { aStore } from '@tests/support/factories/store.factory';
import { describe, expect, it } from 'vitest';
import { bootTarget } from '@/store/resume/boot-target';

function seeded(overrides = {}) {
  const ctx = aStore(overrides);
  const { store } = ctx;
  store.commit('catalog/UPSERT_PRODUCT', aProduct());
  store.commit('checkout/SET_PRODUCT', { id: 'p1', slug: 'aurora' });
  return ctx;
}

describe('bootTarget', () => {
  it('main resume applies only from /', () => {
    const { store } = seeded();
    store.commit('payment/SET_TRANSACTION_ID', 't1');
    expect(bootTarget(store.state, 'collection')).toEqual({ name: 'order', params: { id: 't1' } });
    for (const name of ['product', 'order', 'not-found', undefined, null]) {
      expect(bootTarget(store.state, name), String(name)).toBeNull();
    }
  });

  it('bootTarget is null from / when there is nothing to resume', () => {
    const { store } = aStore();
    expect(bootTarget(store.state, 'collection')).toBeNull();
  });
});
