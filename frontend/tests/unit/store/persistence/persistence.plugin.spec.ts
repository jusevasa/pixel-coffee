import { memoryStorage } from '@tests/support/factories/storage.fakes';
import { aStore } from '@tests/support/factories/store.factory';
import { NOW } from '@tests/support/persistence.fixtures';
import { describe, expect, it, vi } from 'vitest';
import { STORAGE_KEY } from '@/store/persistence/persistence.constants';
import { createPersistencePlugin } from '@/store/persistence/persistence.plugin';

describe('persistence plugin', () => {
  it('the plugin writes on every mutation except the card submodule', async () => {
    const storage = memoryStorage();
    const setItem = vi.spyOn(storage, 'setItem');
    const { store } = aStore({ storage });
    await store.dispatch('checkout/card/update', { number: '4242424242424242' });
    expect(setItem).not.toHaveBeenCalled();
    store.commit('checkout/SET_QUANTITY', 3);
    expect(setItem).toHaveBeenCalledTimes(1);
    const written = String(storage.getItem(STORAGE_KEY));
    expect(JSON.parse(written).checkout.quantity).toBe(3);
    expect(written).not.toContain('4242424242424242');
  });

  it('the plugin does nothing without storage', () => {
    const { store } = aStore({ storage: null });
    expect(() => store.commit('checkout/SET_QUANTITY', 2)).not.toThrow();
    const plugin = createPersistencePlugin(null, () => NOW);
    expect(() => plugin(store)).not.toThrow();
  });
});
