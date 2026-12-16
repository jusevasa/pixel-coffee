import { renderWithStore } from '@tests/support/render';
import { describe, expect, it } from 'vitest';
import App from '@/App.vue';
import { setI18nLocale } from '@/i18n';

describe('App in English', () => {
  it('labels the skip link in English', async () => {
    setI18nLocale('en');
    const { wrapper } = await renderWithStore(App, { route: '/' });
    expect(wrapper.find(`a[href^="#"]`).text()).toBe('Skip to content');
  });
});
