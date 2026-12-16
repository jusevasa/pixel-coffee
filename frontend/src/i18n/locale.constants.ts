export type Locale = 'es' | 'en';

export const LOCALES: readonly Locale[] = ['es', 'en'];

export const DEFAULT_LOCALE: Locale = 'es';

export const LOCALE_STORAGE_KEY = 'pixel-coffee:locale';

export const OG_LOCALE: Readonly<Record<Locale, string>> = {
  es: 'es_CO',
  en: 'en_US',
};
