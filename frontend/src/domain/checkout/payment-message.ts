import { matchesMessage } from '@/i18n/matches-message';

export function isTermsFailure(error: string | null): boolean {
  return matchesMessage(error, 'errors.loadTerms');
}

export function paymentMessage(error: string | null, quoteError: string | null): string | null {
  const shown = isTermsFailure(error) ? null : error;
  return shown ?? quoteError;
}
