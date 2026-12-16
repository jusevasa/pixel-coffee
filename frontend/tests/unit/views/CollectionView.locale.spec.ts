import { renderWithStore } from '@tests/support/render';
import { flushPromises } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import CollectionView from '@/views/CollectionView.vue';

describe('CollectionView page head and language', () => {
  it('re-applies the document title in English without navigating', async () => {
    const { store, router } = await renderWithStore(CollectionView, { route: '/' });
    expect(document.title).toBe('Pixel Coffee — Láminas de café en pixel art');
    const before = router.currentRoute.value.fullPath;
    await store.dispatch('ui/changeLocale', 'en');
    await flushPromises();
    expect(document.title).toBe('Pixel Coffee — Coffee prints in pixel art');
    expect(router.currentRoute.value.fullPath).toBe(before);
  });
});
