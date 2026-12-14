import { describe, expect, it, vi } from 'vitest';
import { anApiError, aProduct, aStore, fakeApi } from '@/test/factories';
import { resumeTarget } from './resume';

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
});

describe('restoreFlow', () => {
  it('restoreFlow refetches the quote for a restored summary', async () => {
    const { store, deps } = seeded();
    store.commit('checkout/SET_STEP', 'summary');
    store.commit('payment/SET_CARD_TOKEN', 'tok_1');
    store.commit('payment/SET_IDEMPOTENCY_KEY', 'k1');
    await store.dispatch('checkout/restoreFlow', 'aurora');
    expect(deps.api.quote).toHaveBeenCalledTimes(1);
    expect(store.state.checkout.step).toBe('summary');
    expect(store.state.checkout.quote).not.toBeNull();
    expect(store.state.payment.idempotencyKey).toBe('k1');
  });

  it('restoreFlow falls back to details when the summary has no card token', async () => {
    const { store, deps } = seeded();
    store.commit('checkout/SET_STEP', 'summary');
    await store.dispatch('checkout/restoreFlow', 'aurora');
    expect(deps.api.quote).not.toHaveBeenCalled();
    expect(store.state.checkout.step).toBe('details');
    expect(store.state.ui.detailsOpen).toBe(true);
    expect(store.state.ui.detailsTab).toBe('card');
  });

  it('restoreFlow falls back to details when the quote fails', async () => {
    const api = fakeApi({ quote: vi.fn().mockRejectedValue(anApiError(500, 'HTTP_500')) });
    const { store } = seeded({ api });
    store.commit('checkout/SET_STEP', 'summary');
    store.commit('payment/SET_CARD_TOKEN', 'tok_1');
    await store.dispatch('checkout/restoreFlow', 'aurora');
    expect(store.state.checkout.step).toBe('details');
    expect(store.state.ui.detailsOpen).toBe(true);
  });

  it('restoreFlow opens the dialog for a restored details step', async () => {
    const { store } = seeded();
    store.commit('checkout/SET_STEP', 'details');
    await store.dispatch('checkout/restoreFlow', 'aurora');
    expect(store.state.ui.detailsOpen).toBe(true);
  });

  it('restoreFlow does nothing for another product or other steps', async () => {
    const { store } = seeded();
    store.commit('checkout/SET_STEP', 'details');
    await store.dispatch('checkout/restoreFlow', 'otra');
    expect(store.state.ui.detailsOpen).toBe(false);
    store.commit('checkout/SET_STEP', 'product');
    await store.dispatch('checkout/restoreFlow', 'aurora');
    expect(store.state.ui.detailsOpen).toBe(false);
    expect(store.state.checkout.step).toBe('product');
  });
});
