import { memoryStorage } from '@tests/support/factories/storage.fakes';
import { aStore } from '@tests/support/factories/store.factory';
import { atReview } from '@tests/support/pay-flow.fixtures';
import { NOW, rawWithPayment } from '@tests/support/persistence.fixtures';
import { describe, expect, it, vi } from 'vitest';
import { CART_STORAGE_KEY } from '@/store/persistence/cart-persistence';
import { createCrossTabSyncPlugin } from '@/store/persistence/cross-tab-sync.plugin';
import { STORAGE_KEY } from '@/store/persistence/persistence.constants';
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

  describe('the payment flow', () => {
    it('never takes the payment flow another tab writes', async () => {
      const { store, storageEvents, setItem } = await syncedReview();
      const before = { ...store.state.payment };
      for (const payment of [
        { payAttempted: true, idempotencyKey: 'k1' },
        { idempotencyKey: 'k1', transactionId: 't1', status: 'PENDING' },
        { idempotencyKey: null, cardToken: null, transactionId: 't1', status: 'APPROVED' },
      ]) {
        otherTabWrites(storageEvents, STORAGE_KEY, flowValue(payment));
        expect(store.state.payment, JSON.stringify(payment)).toEqual(before);
      }
      expect(resumeTarget(store.state)).toBeNull();
      expect(setItem).not.toHaveBeenCalled();
    });
  });

  it('does nothing without storage or without an event source', () => {
    const { store } = aStore({ storage: null, storageEvents: new EventTarget() });
    expect(() => createCrossTabSyncPlugin(null, new EventTarget(), () => NOW)(store)).not.toThrow();
    expect(() => createCrossTabSyncPlugin(memoryStorage(), null, () => NOW)(store)).not.toThrow();
  });
});
