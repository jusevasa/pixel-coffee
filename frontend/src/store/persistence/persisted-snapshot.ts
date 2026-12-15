import type { Quote } from '@/services/types/quote';
import type { PersistedState } from '@/store/types/persisted-state';
import type { RootState } from '@/store/types/root-state';

function copyQuote(quote: Quote | null): Quote | null {
  if (!quote) return null;
  return { ...quote, items: quote.items.map((item) => ({ ...item })) };
}

export function persistedSnapshot(state: RootState, now: Date): PersistedState {
  const { checkout, payment } = state;
  return {
    version: 2,
    savedAt: now.toISOString(),
    checkout: {
      step: checkout.step,
      completed: { ...checkout.completed },
      delivery: { ...checkout.delivery },
      acceptedTerms: checkout.acceptedTerms,
      cardMeta: checkout.cardMeta ? { ...checkout.cardMeta } : null,
      quote: copyQuote(checkout.quote),
      quotedFor: checkout.quotedFor,
    },
    payment: {
      cardToken: payment.cardToken,
      idempotencyKey: payment.idempotencyKey,
      transactionId: payment.transactionId,
      reference: payment.reference,
      status: payment.status,
      payAttempted: payment.payAttempted,
    },
  };
}
