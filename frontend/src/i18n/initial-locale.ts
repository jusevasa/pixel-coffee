import { DEFAULT_LOCALE, LOCALES, type Locale } from '@/i18n/locale.constants';

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value);
}

function primaryTag(language: string): string {
  return language.toLowerCase().split('-')[0] ?? '';
}

export function initialLocale(stored: string | null, languages: readonly string[]): Locale {
  if (isLocale(stored)) return stored;
  const preferred = languages.map(primaryTag).find(isLocale);
  return preferred ?? DEFAULT_LOCALE;
}
