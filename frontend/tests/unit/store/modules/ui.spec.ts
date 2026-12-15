import { aStore } from '@tests/support/factories/store.factory';
import { describe, expect, it } from 'vitest';

describe('ui module', () => {
  it('starts with no notice', () => {
    const { store } = aStore();
    expect(store.state.ui).toEqual({ pendingNotice: null });
  });

  it('takeNotice returns the queued notice once', async () => {
    const { store } = aStore();
    await store.dispatch('ui/queueNotice', 'Hola');
    expect(await store.dispatch('ui/takeNotice')).toBe('Hola');
    expect(await store.dispatch('ui/takeNotice')).toBeNull();
  });
});
