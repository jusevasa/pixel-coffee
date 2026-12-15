import { memoryStorage } from '@tests/support/factories/storage.fakes';
import { aStore } from '@tests/support/factories/store.factory';
import { NOW } from '@tests/support/persistence.fixtures';
import { describe, expect, it, vi } from 'vitest';
import { STORAGE_KEY } from '@/store/persistence/persistence.constants';
import { createPersistencePlugin } from '@/store/persistence/persistence.plugin';

function flowWrites(setItem: { mock: { calls: [string, string][] } }) {
  return setItem.mock.calls.filter(([key]) => key === STORAGE_KEY);
}

describe('persistence plugin', () => {
  it('stores the flow under the v2 key', () => {
    expect(STORAGE_KEY).toBe('pixel-coffee:flow:v2');
  });

  it('writes only on flow mutations, never on the card submodule, the cart, the catalog or the ui', async () => {
    const storage = memoryStorage();
    const setItem = vi.spyOn(storage, 'setItem');
    const { store } = aStore({ storage });
    await store.dispatch('checkout/card/update', { number: '4242424242424242' });
    expect(flowWrites(setItem)).toHaveLength(0);
    store.commit('cart/SET_ITEMS', [{ productId: 'p1', quantity: 2 }]);
    store.commit('cart/CLEAR');
    store.commit('catalog/SET_PRODUCTS', []);
    store.commit('ui/SET_CART_OPEN', true);
    store.commit('ui/SET_NOTICE', 'Aviso');
    expect(flowWrites(setItem)).toHaveLength(0);
    store.commit('checkout/SET_STEP', 'card');
    expect(flowWrites(setItem)).toHaveLength(1);
    store.commit('payment/SET_POLLING', 'polling');
    expect(flowWrites(setItem)).toHaveLength(2);
    const written = String(storage.getItem(STORAGE_KEY));
    expect(JSON.parse(written).checkout.step).toBe('card');
    expect(written).not.toContain('4242424242424242');
  });

  it('does nothing without storage', () => {
    const { store } = aStore({ storage: null });
    expect(() => store.commit('checkout/SET_STEP', 'card')).not.toThrow();
    const plugin = createPersistencePlugin(null, () => NOW);
    expect(() => plugin(store)).not.toThrow();
  });
});
