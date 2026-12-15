import { aStore } from '@tests/support/factories/store.factory';
import { describe, expect, it } from 'vitest';

describe('ui module', () => {
  it('starts with no notice and the cart closed', () => {
    const { store } = aStore();
    expect(store.state.ui).toEqual({ pendingNotice: null, cartOpen: false });
  });

  it('takeNotice returns the queued notice once', async () => {
    const { store } = aStore();
    await store.dispatch('ui/queueNotice', 'Hola');
    expect(await store.dispatch('ui/takeNotice')).toBe('Hola');
    expect(await store.dispatch('ui/takeNotice')).toBeNull();
  });

  it('opens and closes the cart', async () => {
    const { store } = aStore();
    await store.dispatch('ui/openCart');
    expect(store.state.ui.cartOpen).toBe(true);
    await store.dispatch('ui/closeCart');
    expect(store.state.ui.cartOpen).toBe(false);
  });
});
