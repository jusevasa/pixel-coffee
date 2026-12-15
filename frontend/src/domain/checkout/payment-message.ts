import { FAILURE_COPY } from '@/domain/errors/failure-copy.map';

export function paymentMessage(error: string | null, quoteError: string | null): string | null {
  const shown = error === FAILURE_COPY.loadTerms.fallback ? null : error;
  return shown ?? quoteError;
}
