import { DEFAULT_LOCALE, LOCALES, type Locale } from '@/i18n/locale.constants';

const ENGLISH_PREFIX = 'en';

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value);
}

export function initialLocale(stored: string | null, languages: readonly string[]): Locale {
  if (isLocale(stored)) return stored;
  const english = languages.some((language) => language.toLowerCase().startsWith(ENGLISH_PREFIX));
  return english ? 'en' : DEFAULT_LOCALE;
}
