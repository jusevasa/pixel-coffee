import { describe, expect, it } from 'vitest';
import { aStore } from '@/test/factories';

describe('payment module', () => {
  it('starts with every field in its initial value', () => {
    const { store } = aStore();
    expect(store.state.payment).toEqual({
      acceptance: null,
      cardToken: null,
      idempotencyKey: null,
      transactionId: null,
      reference: null,
      status: null,
      transaction: null,
      polling: 'idle',
      busy: null,
      error: null,
    });
  });

  it('mutations set each field and RESET restores the initial state', () => {
    const { store } = aStore();
    store.commit('payment/SET_TRANSACTION_ID', 't1');
    store.commit('payment/SET_REFERENCE', 'ref');
    store.commit('payment/SET_STATUS', 'PENDING');
    store.commit('payment/SET_POLLING', 'polling');
    store.commit('payment/SET_BUSY', 'paying');
    store.commit('payment/SET_ERROR', 'x');
    store.commit('payment/SET_ACCEPTANCE', null);
    store.commit('payment/SET_TRANSACTION', null);
    expect(store.state.payment.transactionId).toBe('t1');
    expect(store.state.payment.busy).toBe('paying');
    store.commit('payment/RESET');
    expect(store.state.payment.transactionId).toBeNull();
    expect(store.state.payment.polling).toBe('idle');
  });

  it('ensureIdempotencyKey only creates a key when there is none', async () => {
    const { store } = aStore();
    await store.dispatch('payment/ensureIdempotencyKey');
    await store.dispatch('payment/ensureIdempotencyKey');
    expect(store.state.payment.idempotencyKey).toBe('id-1');
  });
});
