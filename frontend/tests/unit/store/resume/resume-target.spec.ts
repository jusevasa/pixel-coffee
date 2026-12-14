import { aProduct } from '@tests/support/factories/product.factory';
import { aStore } from '@tests/support/factories/store.factory';
import { describe, expect, it } from 'vitest';
import { resumeTarget } from '@/store/resume/resume-target';

function seeded(overrides = {}) {
  const ctx = aStore(overrides);
  const { store } = ctx;
  store.commit('catalog/UPSERT_PRODUCT', aProduct());
  store.commit('checkout/SET_PRODUCT', { id: 'p1', slug: 'aurora' });
  return ctx;
}

describe('resumeTarget', () => {
  it('resumeTarget goes to the order when there is a transaction id', () => {
    const { store } = seeded();
    store.commit('payment/SET_TRANSACTION_ID', 't1');
    expect(resumeTarget(store.state)).toEqual({ name: 'order', params: { id: 't1' } });
  });

  it('resumeTarget goes back to the product step when the flow is half done', () => {
    const { store } = seeded();
    store.commit('checkout/SET_STEP', 'details');
    expect(resumeTarget(store.state)).toEqual({ name: 'product', params: { slug: 'aurora' } });
    store.commit('checkout/SET_STEP', 'summary');
    expect(resumeTarget(store.state)).toEqual({ name: 'product', params: { slug: 'aurora' } });
  });

  it('resumeTarget is null on a fresh state', () => {
    const { store } = aStore();
    expect(resumeTarget(store.state)).toBeNull();
    const { store: other } = seeded();
    expect(resumeTarget(other.state)).toBeNull();
  });

  it('resumeTarget goes to a pending order', () => {
    const { store } = seeded();
    store.commit('payment/SET_TRANSACTION_ID', 't1');
    store.commit('payment/SET_STATUS', 'PENDING');
    expect(resumeTarget(store.state)).toEqual({ name: 'order', params: { id: 't1' } });
  });

  it('resumeTarget ignores final statuses', () => {
    const { store } = seeded();
    store.commit('payment/SET_TRANSACTION_ID', 't1');
    for (const status of ['APPROVED', 'DECLINED', 'VOIDED', 'ERROR', 'EXPIRED'] as const) {
      store.commit('payment/SET_STATUS', status);
      store.commit('checkout/SET_STEP', 'result');
      expect(resumeTarget(store.state), status).toBeNull();
      store.commit('checkout/SET_STEP', 'summary');
      expect(resumeTarget(store.state), status).toEqual({
        name: 'product',
        params: { slug: 'aurora' },
      });
    }
  });
});
