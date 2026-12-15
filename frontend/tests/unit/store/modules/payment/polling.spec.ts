import { fakeApi } from '@tests/support/factories/api.fake';
import { aStore } from '@tests/support/factories/store.factory';
import { aTransactionView } from '@tests/support/factories/transaction-view.factory';
import { afterEach, describe, expect, it, vi } from 'vitest';

function pendingThenApproved() {
  return vi
    .fn()
    .mockResolvedValueOnce(aTransactionView({ status: 'PENDING' }))
    .mockResolvedValueOnce(aTransactionView({ status: 'APPROVED' }));
}

describe('payment polling', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('two stores poll independently', async () => {
    vi.useFakeTimers();
    const first = aStore({ api: fakeApi({ getTransaction: pendingThenApproved() }) }).store;
    const second = aStore({ api: fakeApi({ getTransaction: pendingThenApproved() }) }).store;
    first.commit('payment/ADOPT_TRANSACTION', 't1');
    second.commit('payment/ADOPT_TRANSACTION', 't1');
    const firstDone = first.dispatch('payment/pollTransaction', 't1');
    const secondDone = second.dispatch('payment/pollTransaction', 't1');
    await vi.advanceTimersByTimeAsync(2000);
    await Promise.all([firstDone, secondDone]);
    for (const store of [first, second]) {
      expect(store.state.payment.polling).toBe('idle');
      expect(store.state.payment.status).toBe('APPROVED');
    }
  });
});
