import { aQuote, aQuoteItem } from '@tests/support/factories/quote.factory';
import { atReview, payDelivery } from '@tests/support/pay-flow.fixtures';
import { quoteKey } from '@/domain/checkout/quote-key';
import { FLOW_TTL_MS } from '@/store/persistence/persistence.constants';

export const NOW = new Date('2026-12-14T12:00:00Z');

export const EXPIRED = new Date(NOW.getTime() - FLOW_TTL_MS - 1000);

export const delivery = payDelivery;

export const storedQuote = aQuote({
  items: [aQuoteItem({ quantity: 2, subtotalInCents: 18000000 })],
  subtotalInCents: 18000000,
  totalInCents: 19500000,
});

export async function filledStore(storage: Storage | null = null) {
  const ctx = await atReview({ deps: { storage } });
  const { store } = ctx;
  store.commit('payment/SET_ACCEPTANCE', {
    acceptanceToken: 'acceptanceToken-secret',
    acceptancePermalink: 'x',
    personalAuthToken: 'p',
    personalAuthPermalink: 'y',
  });
  await store.dispatch('checkout/card/update', {
    number: '4242424242424242',
    cvc: '123',
    expiry: '12/29',
  });
  return ctx;
}

export function rawAt(savedAt: Date, patch: Record<string, unknown> = {}): string {
  return JSON.stringify({
    version: 2,
    savedAt: savedAt.toISOString(),
    checkout: {
      step: 'review',
      completed: { delivery: true, card: true },
      delivery,
      acceptedTerms: true,
      cardMeta: { brand: 'VISA', last4: '4242', installments: 3 },
      quote: storedQuote,
      quotedFor: quoteKey([{ productId: 'p1', quantity: 2 }], 'BOG'),
    },
    payment: {
      cardToken: 'tok_1',
      idempotencyKey: 'k1',
      transactionId: null,
      reference: null,
      status: null,
      payAttempted: false,
    },
    ...patch,
  });
}

export function rawWithPayment(payment: Record<string, unknown>, savedAt = EXPIRED): string {
  const base = JSON.parse(rawAt(savedAt));
  return JSON.stringify({ ...base, payment: { ...base.payment, ...payment } });
}

export function cartRaw(): string {
  return JSON.stringify({
    version: 1,
    changedAt: NOW.toISOString(),
    items: [{ productId: 'p1', quantity: 2 }],
  });
}

export function rawV1At(savedAt: Date): string {
  return JSON.stringify({
    version: 1,
    savedAt: savedAt.toISOString(),
    checkout: {
      productId: 'p1',
      slug: 'aurora',
      quantity: 2,
      step: 'summary',
      delivery: { ...delivery, acceptedTerms: true },
      cardMeta: { brand: 'VISA', last4: '4242', installments: 3 },
    },
    payment: {
      cardToken: 'tok_1',
      idempotencyKey: 'k1',
      transactionId: null,
      reference: null,
      status: null,
    },
  });
}
