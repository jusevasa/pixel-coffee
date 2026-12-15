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
    const firstGet = pendingThenApproved();
    const secondGet = pendingThenApproved();
    const first = aStore({ api: fakeApi({ getTransaction: firstGet }) }).store;
    const second = aStore({ api: fakeApi({ getTransaction: secondGet }) }).store;
    first.commit('payment/ADOPT_TRANSACTION', 't1');
    second.commit('payment/ADOPT_TRANSACTION', 't1');
    const firstDone = first.dispatch('payment/pollTransaction', 't1');
    const secondDone = second.dispatch('payment/pollTransaction', 't1');
    await vi.advanceTimersByTimeAsync(1999);
    expect(firstGet).toHaveBeenCalledTimes(1);
    expect(secondGet).toHaveBeenCalledTimes(1);
    for (const store of [first, second]) {
      expect(store.state.payment.polling).toBe('polling');
      expect(store.state.payment.status).toBe('PENDING');
    }
    await vi.advanceTimersByTimeAsync(1);
    await Promise.all([firstDone, secondDone]);
    expect(firstGet).toHaveBeenCalledTimes(2);
    expect(secondGet).toHaveBeenCalledTimes(2);
    for (const store of [first, second]) {
      expect(store.state.payment.polling).toBe('idle');
      expect(store.state.payment.status).toBe('APPROVED');
    }
  });
});
