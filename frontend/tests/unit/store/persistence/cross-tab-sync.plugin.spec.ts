import { memoryStorage } from '@tests/support/factories/storage.fakes';
import { aStore } from '@tests/support/factories/store.factory';
import { atReview, validCard } from '@tests/support/pay-flow.fixtures';
import { NOW, rawWithPayment } from '@tests/support/persistence.fixtures';
import { describe, expect, it, vi } from 'vitest';
import { CART_STORAGE_KEY } from '@/store/persistence/cart-persistence';
import { createCrossTabSyncPlugin } from '@/store/persistence/cross-tab-sync.plugin';
import { STORAGE_KEY } from '@/store/persistence/persistence.constants';
import { purchaseBusy } from '@/store/resume/purchase-busy';
import { resumeTarget } from '@/store/resume/resume-target';

function cartValue(items: unknown[], changedAt: string | null = NOW.toISOString()): string {
  return JSON.stringify({ version: 1, changedAt, items });
}

function flowValue(payment: Record<string, unknown>): string {
  return rawWithPayment(payment, NOW);
}

function otherTabWrites(events: EventTarget, key: string | null, newValue: string | null) {
  events.dispatchEvent(new StorageEvent('storage', { key, newValue }));
}

function syncedStore() {
  const storage = memoryStorage();
  const storageEvents = new EventTarget();
  const ctx = aStore({ storage, storageEvents });
  const setItem = vi.spyOn(storage, 'setItem');
  return { ...ctx, storage, storageEvents, setItem };
}

async function syncedReview() {
  const storage = memoryStorage();
  const storageEvents = new EventTarget();
  const ctx = await atReview({ deps: { storage, storageEvents } });
  const setItem = vi.spyOn(storage, 'setItem');
  return { ...ctx, storage, storageEvents, setItem };
}

describe('cross-tab sync plugin', () => {
  describe('the cart', () => {
    it('takes the cart another tab wrote and never writes it back', () => {
      const { store, storageEvents, setItem } = syncedStore();
      otherTabWrites(
        storageEvents,
        CART_STORAGE_KEY,
        cartValue([
          { productId: 'p1', quantity: 2 },
          { productId: 'p2', quantity: 1 },
        ]),
      );
      expect(store.state.cart.items).toEqual([
        { productId: 'p1', quantity: 2 },
        { productId: 'p2', quantity: 1 },
      ]);
      expect(setItem).not.toHaveBeenCalled();
    });

    it('empties the cart when another tab clears or removes it', () => {
      const { store, storageEvents } = syncedStore();
      otherTabWrites(
        storageEvents,
        CART_STORAGE_KEY,
        cartValue([{ productId: 'p1', quantity: 2 }]),
      );
      otherTabWrites(storageEvents, CART_STORAGE_KEY, cartValue([], null));
      expect(store.state.cart.items).toEqual([]);
      otherTabWrites(
        storageEvents,
        CART_STORAGE_KEY,
        cartValue([{ productId: 'p1', quantity: 2 }]),
      );
      otherTabWrites(storageEvents, CART_STORAGE_KEY, null);
      expect(store.state.cart.items).toEqual([]);
    });

    it('keeps the cart of an unanswered attempt, so its replay sends the same purchase', async () => {
      const { store, storageEvents } = await syncedReview();
      store.commit('payment/SET_PAY_ATTEMPTED', true);
      otherTabWrites(
        storageEvents,
        CART_STORAGE_KEY,
        cartValue([{ productId: 'p1', quantity: 5 }]),
      );
      expect(store.state.cart.items).toEqual([{ productId: 'p1', quantity: 2 }]);
    });

    it('ignores other keys and a storage clear', () => {
      const { store, storageEvents } = syncedStore();
      otherTabWrites(storageEvents, 'otra-clave', cartValue([{ productId: 'p1', quantity: 2 }]));
      otherTabWrites(storageEvents, null, null);
      expect(store.state.cart.items).toEqual([]);
      expect(store.state.payment.payAttempted).toBe(false);
    });
  });

  describe('the payment guard', () => {
    it('adopts the unanswered attempt of another tab without writing it back', async () => {
      const { store, storageEvents, setItem } = await syncedReview();
      otherTabWrites(
        storageEvents,
        STORAGE_KEY,
        flowValue({ payAttempted: true, idempotencyKey: 'k1' }),
      );
      expect(store.state.payment.payAttempted).toBe(true);
      expect(store.state.payment.idempotencyKey).toBe('k1');
      expect(setItem).not.toHaveBeenCalled();
      expect(purchaseBusy(store.state)).toBe(true);
      expect(resumeTarget(store.state)).toEqual({ name: 'pay' });
      await store.dispatch('checkout/card/update', validCard);
      expect(await store.dispatch('payment/tokenizeCard')).toBe(false);
      expect(await store.dispatch('payment/discardCard')).toBe(false);
      expect(store.state.payment.idempotencyKey).toBe('k1');
    });

    it('adopts the order in progress of another tab, then its final status', () => {
      const { store, storageEvents } = syncedStore();
      otherTabWrites(
        storageEvents,
        STORAGE_KEY,
        flowValue({ idempotencyKey: 'k1', transactionId: 't1', status: 'PENDING' }),
      );
      expect(store.state.payment.transactionId).toBe('t1');
      expect(store.state.payment.status).toBe('PENDING');
      expect(resumeTarget(store.state)).toEqual({ name: 'order', params: { id: 't1' } });
      otherTabWrites(
        storageEvents,
        STORAGE_KEY,
        flowValue({
          idempotencyKey: null,
          cardToken: null,
          transactionId: 't1',
          status: 'APPROVED',
        }),
      );
      expect(store.state.payment.status).toBe('APPROVED');
      expect(store.state.payment.idempotencyKey).toBeNull();
      expect(resumeTarget(store.state)).toBeNull();
    });

    it('releases an adopted attempt once that attempt has an order in the other tab', () => {
      const { store, storageEvents } = syncedStore();
      otherTabWrites(
        storageEvents,
        STORAGE_KEY,
        flowValue({ payAttempted: true, idempotencyKey: 'k1' }),
      );
      otherTabWrites(
        storageEvents,
        STORAGE_KEY,
        flowValue({ idempotencyKey: 'k1', transactionId: 't1', status: 'PENDING' }),
      );
      expect(store.state.payment.payAttempted).toBe(false);
      expect(store.state.payment.transactionId).toBe('t1');
    });

    it('never clears an unanswered attempt from a snapshot without a guard', async () => {
      const { store, storageEvents } = await syncedReview();
      store.commit('payment/SET_PAY_ATTEMPTED', true);
      for (const payment of [
        { idempotencyKey: 'id-1' },
        { idempotencyKey: null },
        { idempotencyKey: 'id-1', transactionId: 't0', status: 'APPROVED' },
      ]) {
        otherTabWrites(storageEvents, STORAGE_KEY, flowValue(payment));
        expect(store.state.payment.payAttempted, JSON.stringify(payment)).toBe(true);
        expect(store.state.payment.idempotencyKey).toBe('id-1');
      }
    });

    it('never swaps an unanswered attempt here for another attempt', async () => {
      const { store, storageEvents } = await syncedReview();
      store.commit('payment/SET_PAY_ATTEMPTED', true);
      otherTabWrites(
        storageEvents,
        STORAGE_KEY,
        flowValue({ payAttempted: true, idempotencyKey: 'k2' }),
      );
      otherTabWrites(
        storageEvents,
        STORAGE_KEY,
        flowValue({ idempotencyKey: 'k2', transactionId: 't2', status: 'PENDING' }),
      );
      expect(store.state.payment.idempotencyKey).toBe('id-1');
      expect(store.state.payment.payAttempted).toBe(true);
      expect(store.state.payment.transactionId).toBeNull();
    });

    it('ignores a snapshot with no guard, a removed key and a corrupt value', async () => {
      const { store, storageEvents } = await syncedReview();
      for (const value of [flowValue({}), null, '{no json']) {
        otherTabWrites(storageEvents, STORAGE_KEY, value);
        expect(store.state.payment.idempotencyKey).toBe('id-1');
        expect(store.state.payment.cardToken).toBe('tok_1');
        expect(store.state.payment.payAttempted).toBe(false);
      }
    });
  });

  it('does nothing without storage or without an event source', () => {
    const { store } = aStore({ storage: null, storageEvents: new EventTarget() });
    expect(() => createCrossTabSyncPlugin(null, new EventTarget(), () => NOW)(store)).not.toThrow();
    expect(() => createCrossTabSyncPlugin(memoryStorage(), null, () => NOW)(store)).not.toThrow();
  });
});
