import { createI18n } from 'vue-i18n';
import { DEFAULT_LOCALE, type Locale } from '@/i18n/locale.constants';
import { en } from '@/i18n/locales/en';
import { es, type MessageSchema } from '@/i18n/locales/es';

export const i18n = createI18n<[MessageSchema], Locale, false>({
  legacy: false,
  locale: DEFAULT_LOCALE,
  fallbackLocale: DEFAULT_LOCALE,
  messages: { es, en },
});

export const t = i18n.global.t;

export function setI18nLocale(locale: Locale): void {
  i18n.global.locale.value = locale;
}

export function currentLocale(): Locale {
  return i18n.global.locale.value;
}
