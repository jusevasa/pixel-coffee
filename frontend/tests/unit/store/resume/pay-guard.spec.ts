import { aStore } from '@tests/support/factories/store.factory';
import { describe, expect, it } from 'vitest';
import { payGuard } from '@/store/resume/pay-guard';

describe('payGuard', () => {
  it('sends a transaction in progress to its order, whatever the cart holds', () => {
    const { store } = aStore();
    store.commit('payment/SET_TRANSACTION_ID', 't1');
    store.commit('payment/SET_STATUS', 'PENDING');
    expect(payGuard(store.state, false)).toEqual({ name: 'order', params: { id: 't1' } });
    expect(payGuard(store.state, true)).toEqual({ name: 'order', params: { id: 't1' } });
    store.commit('payment/SET_PAY_ATTEMPTED', true);
    expect(payGuard(store.state, true)).toEqual({ name: 'order', params: { id: 't1' } });
  });

  it('stays on the page while an attempt is unanswered, even with an empty cart', () => {
    const { store } = aStore();
    store.commit('payment/SET_PAY_ATTEMPTED', true);
    expect(payGuard(store.state, true)).toBeNull();
    expect(payGuard(store.state, false)).toBeNull();
  });

  it('sends an empty cart to the collection', () => {
    const { store } = aStore();
    expect(payGuard(store.state, true)).toEqual({ name: 'collection' });
    store.commit('payment/SET_TRANSACTION_ID', 't1');
    store.commit('payment/SET_STATUS', 'DECLINED');
    expect(payGuard(store.state, true)).toEqual({ name: 'collection' });
  });

  it('lets a cart with works in when nothing is in progress', () => {
    const { store } = aStore();
    expect(payGuard(store.state, false)).toBeNull();
    store.commit('payment/SET_TRANSACTION_ID', 't1');
    store.commit('payment/SET_STATUS', 'APPROVED');
    expect(payGuard(store.state, false)).toBeNull();
  });
});
