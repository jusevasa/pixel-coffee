import { config } from '@vue/test-utils';
import { afterEach, vi } from 'vitest';
import { i18n, setI18nLocale } from '@/i18n';

if (typeof window !== 'undefined') {
  window.scrollTo = vi.fn();
}

config.global.plugins.push(i18n);

afterEach(() => {
  setI18nLocale('es');
});
