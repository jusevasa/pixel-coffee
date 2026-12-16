import { aStore } from '@tests/support/factories/store.factory';
import { renderWithStore } from '@tests/support/render';
import { describe, expect, it } from 'vitest';
import App from '@/App.vue';

describe('App in English', () => {
  it('labels the skip link in English', async () => {
    const { store } = aStore({ languages: ['en-US'] });
    const { wrapper } = await renderWithStore(App, { route: '/', store });
    expect(wrapper.find(`a[href^="#"]`).text()).toBe('Skip to content');
  });
});
