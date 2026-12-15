import { aStore } from '@tests/support/factories/store.factory';
import { describe, expect, it } from 'vitest';
import { bootTarget } from '@/store/resume/boot-target';

describe('bootTarget', () => {
  it('main resume applies only from /', () => {
    const { store } = aStore();
    store.commit('payment/SET_TRANSACTION_ID', 't1');
    expect(bootTarget(store.state, 'collection')).toEqual({ name: 'order', params: { id: 't1' } });
    for (const name of ['product', 'order', 'pay', 'not-found', undefined, null]) {
      expect(bootTarget(store.state, name), String(name)).toBeNull();
    }
  });

  it('sends an unanswered attempt from / to the payment page', () => {
    const { store } = aStore();
    store.commit('payment/SET_PAY_ATTEMPTED', true);
    expect(bootTarget(store.state, 'collection')).toEqual({ name: 'pay' });
  });

  it('is null from / when there is nothing to resume', () => {
    const { store } = aStore();
    expect(bootTarget(store.state, 'collection')).toBeNull();
  });
});
