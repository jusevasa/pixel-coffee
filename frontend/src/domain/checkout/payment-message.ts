import { en } from '@/i18n/locales/en';
import { es } from '@/i18n/locales/es';

const TERMS_FAILURES: ReadonlySet<string> = new Set([es.errors.loadTerms, en.errors.loadTerms]);

export function paymentMessage(error: string | null, quoteError: string | null): string | null {
  const shown = error !== null && TERMS_FAILURES.has(error) ? null : error;
  return shown ?? quoteError;
}
