import { aStore } from '@tests/support/factories/store.factory';
import { describe, expect, it } from 'vitest';

describe('ui module', () => {
  it('takeNotice returns the queued notice once', async () => {
    const { store } = aStore();
    await store.dispatch('ui/queueNotice', 'Hola');
    expect(await store.dispatch('ui/takeNotice')).toBe('Hola');
    expect(await store.dispatch('ui/takeNotice')).toBeNull();
  });

  it('openDetails defaults to the card tab', async () => {
    const { store } = aStore();
    await store.dispatch('ui/setDetailsTab', 'delivery');
    await store.dispatch('ui/openDetails');
    expect(store.state.ui.detailsOpen).toBe(true);
    expect(store.state.ui.detailsTab).toBe('card');
  });

  it('closes details and switches tabs', async () => {
    const { store } = aStore();
    await store.dispatch('ui/openDetails', 'delivery');
    expect(store.state.ui.detailsTab).toBe('delivery');
    await store.dispatch('ui/closeDetails');
    expect(store.state.ui.detailsOpen).toBe(false);
  });

  it('starts with details closed on the card tab and no notice', () => {
    const { store } = aStore();
    expect(store.state.ui).toEqual({ detailsOpen: false, detailsTab: 'card', pendingNotice: null });
  });
});
