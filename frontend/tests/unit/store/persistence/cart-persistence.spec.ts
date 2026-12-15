import { aProduct } from '@tests/support/factories/product.factory';
import { memoryStorage } from '@tests/support/factories/storage.fakes';
import { aStore } from '@tests/support/factories/store.factory';
import { describe, expect, it, vi } from 'vitest';
import { CART_TTL_MS } from '@/domain/cart/cart.constants';
import {
  CART_STORAGE_KEY,
  cartSnapshot,
  readPersistedCart,
} from '@/store/persistence/cart-persistence';

const NOW = new Date('2026-12-14T12:00:00Z');

function raw(changedAt: string | null, items: unknown, version = 1): string {
  return JSON.stringify({ version, changedAt, items });
}

describe('cart persistence', () => {
  it('uses its own key', () => {
    expect(CART_STORAGE_KEY).toBe('pixel-coffee:cart:v1');
  });

  it('round trips only productId and quantity', () => {
    const snapshot = cartSnapshot({
      changedAt: NOW.toISOString(),
      items: [{ productId: 'a', quantity: 2, extra: 'x' } as never],
    });
    expect(snapshot).toEqual({
      version: 1,
      changedAt: NOW.toISOString(),
      items: [{ productId: 'a', quantity: 2 }],
    });
    expect(readPersistedCart(JSON.stringify(snapshot), NOW)).toEqual([
      { productId: 'a', quantity: 2 },
    ]);
  });

  it('survives at exactly seven days and expires one millisecond later', () => {
    const items = [{ productId: 'a', quantity: 1 }];
    const exact = new Date(NOW.getTime() - CART_TTL_MS).toISOString();
    const late = new Date(NOW.getTime() - CART_TTL_MS - 1).toISOString();
    expect(readPersistedCart(raw(exact, items), NOW)).toEqual(items);
    expect(readPersistedCart(raw(late, items), NOW)).toBeNull();
  });

  it('drops invalid json, unknown versions and malformed entries', () => {
    const at = NOW.toISOString();
    expect(readPersistedCart(null, NOW)).toBeNull();
    expect(readPersistedCart('{nope', NOW)).toBeNull();
    expect(readPersistedCart(raw(at, [], 2), NOW)).toBeNull();
    expect(readPersistedCart(raw(null, []), NOW)).toBeNull();
    expect(readPersistedCart(raw(at, 'x'), NOW)).toBeNull();
    expect(
      readPersistedCart(
        raw(at, [
          { productId: 'a', quantity: 9 },
          { productId: 'b', quantity: 2 },
          { productId: 'b', quantity: 3 },
          { productId: '', quantity: 1 },
          { productId: 'c', quantity: 1.5 },
          null,
        ]),
        NOW,
      ),
    ).toEqual([{ productId: 'b', quantity: 2 }]);
  });

  it('the plugin writes only on cart mutations and the store restores them', () => {
    const storage = memoryStorage();
    const setItem = vi.spyOn(storage, 'setItem');
    const { store } = aStore({ storage });
    store.commit('catalog/SET_PRODUCTS', [aProduct({ id: 'a' })]);
    const cartWrites = () => setItem.mock.calls.filter(([key]) => key === CART_STORAGE_KEY);
    expect(cartWrites()).toHaveLength(0);
    store.commit('cart/SET_ITEMS', [{ productId: 'a', quantity: 2 }]);
    expect(cartWrites()).toHaveLength(1);
    const restored = aStore({ storage });
    expect(restored.store.state.cart.items).toEqual([{ productId: 'a', quantity: 2 }]);
  });
});
