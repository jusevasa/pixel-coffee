import { aStore } from '@tests/support/factories/store.factory';
import { describe, expect, it } from 'vitest';
import { resumeTarget } from '@/store/resume/resume-target';

describe('resumeTarget', () => {
  it('goes to the order while its transaction is not final', () => {
    const { store } = aStore();
    store.commit('payment/SET_TRANSACTION_ID', 't1');
    expect(resumeTarget(store.state)).toEqual({ name: 'order', params: { id: 't1' } });
    store.commit('payment/SET_STATUS', 'PENDING');
    expect(resumeTarget(store.state)).toEqual({ name: 'order', params: { id: 't1' } });
  });

  it('ignores final statuses', () => {
    const { store } = aStore();
    store.commit('payment/SET_TRANSACTION_ID', 't1');
    for (const status of ['APPROVED', 'DECLINED', 'VOIDED', 'ERROR', 'EXPIRED'] as const) {
      store.commit('payment/SET_STATUS', status);
      expect(resumeTarget(store.state), status).toBeNull();
    }
  });

  it('goes to the payment page while an attempt is unanswered', () => {
    const { store } = aStore();
    store.commit('payment/SET_PAY_ATTEMPTED', true);
    expect(resumeTarget(store.state)).toEqual({ name: 'pay' });
    store.commit('payment/SET_TRANSACTION_ID', 't1');
    store.commit('payment/SET_STATUS', 'APPROVED');
    expect(resumeTarget(store.state)).toEqual({ name: 'pay' });
  });

  it('prefers the order in progress over an unanswered attempt', () => {
    const { store } = aStore();
    store.commit('payment/SET_PAY_ATTEMPTED', true);
    store.commit('payment/SET_TRANSACTION_ID', 't1');
    expect(resumeTarget(store.state)).toEqual({ name: 'order', params: { id: 't1' } });
  });

  it('is null on a fresh state and for a half-done payment page', () => {
    const { store } = aStore();
    expect(resumeTarget(store.state)).toBeNull();
    store.commit('checkout/SET_STEP', 'review');
    store.commit('checkout/SET_COMPLETED', { delivery: true, card: true });
    store.commit('payment/SET_CARD_TOKEN', 'tok_1');
    expect(resumeTarget(store.state)).toBeNull();
  });
});
