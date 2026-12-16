import { memoryStorage } from '@tests/support/factories/storage.fakes';
import { aStore } from '@tests/support/factories/store.factory';
import { delivery, NOW, rawAt, rawV1At, storedQuote } from '@tests/support/persistence.fixtures';
import { describe, expect, it } from 'vitest';
import { FLOW_TTL_MS, STORAGE_KEY } from '@/store/persistence/persistence.constants';
import { readPersisted } from '@/store/persistence/read-persisted';

const base = JSON.parse(rawAt(NOW));

function withCheckout(patch: Record<string, unknown>): string {
  return JSON.stringify({ ...base, checkout: { ...base.checkout, ...patch } });
}

function withPayment(patch: Record<string, unknown>): string {
  return JSON.stringify({ ...base, payment: { ...base.payment, ...patch } });
}

describe('read persisted', () => {
  it('restores the v2 flow with its step, completed steps, terms, card meta and quote', () => {
    const restored = readPersisted(rawAt(NOW), NOW);
    expect(restored?.checkout).toEqual({
      step: 'review',
      completed: { delivery: true, card: true },
      delivery,
      acceptedTerms: true,
      cardMeta: { brand: 'VISA', last4: '4242', installments: 3 },
      quote: storedQuote,
      quotedFor: base.checkout.quotedFor,
    });
    expect(restored?.payment).toEqual(base.payment);
  });

  it('restores an American Express card meta', () => {
    const cardMeta = { brand: 'AMEX', last4: '0005', installments: 1 };
    expect(readPersisted(withCheckout({ cardMeta }), NOW)?.checkout.cardMeta).toEqual(cardMeta);
  });

  it('rejects every invalid checkout shape', () => {
    const patches: Record<string, unknown>[] = [
      { step: 'otro' },
      { step: 'summary' },
      { step: undefined },
      { completed: null },
      { completed: { delivery: true } },
      { completed: { delivery: 'si', card: false } },
      { delivery: null },
      { delivery: { ...delivery, email: 4 } },
      { delivery: { fullName: 'Ana' } },
      { acceptedTerms: 'si' },
      { acceptedTerms: undefined },
      { cardMeta: { brand: 'DINERS', last4: '4242', installments: 1 } },
      { cardMeta: { brand: 'VISA', last4: '42', installments: 1 } },
      { cardMeta: { brand: 'VISA', last4: '4242', installments: 0 } },
      { cardMeta: { brand: 'VISA', last4: '4242', installments: 37 } },
      { cardMeta: 'x' },
      { cardMeta: undefined },
      { quotedFor: 5 },
    ];
    for (const patch of patches) {
      expect(readPersisted(withCheckout(patch), NOW), JSON.stringify(patch)).toBeNull();
    }
  });

  it('rejects every invalid payment shape', () => {
    const patches: Record<string, unknown>[] = [
      { status: 'RARO' },
      { status: 5 },
      { cardToken: 5 },
      { idempotencyKey: 5 },
      { transactionId: 5 },
      { reference: 5 },
      { payAttempted: 'si' },
      { payAttempted: 1 },
      { payAttempted: null },
      { payAttempted: undefined },
    ];
    for (const patch of patches) {
      expect(readPersisted(withPayment(patch), NOW), JSON.stringify(patch)).toBeNull();
    }
  });

  it('restores a malformed quote as null and keeps the rest of the flow', () => {
    const item = storedQuote.items[0];
    const quotes: unknown[] = [
      'x',
      5,
      [],
      { totalInCents: 1 },
      { ...storedQuote, currency: 'USD' },
      { ...storedQuote, totalInCents: -1 },
      { ...storedQuote, totalInCents: 1.5 },
      { ...storedQuote, cityName: 3 },
      { ...storedQuote, items: 'x' },
      { ...storedQuote, items: [{ ...item, quantity: '2' }] },
      { ...storedQuote, items: [{ ...item, productId: 7 }] },
      { ...storedQuote, items: [null] },
    ];
    for (const quote of quotes) {
      const restored = readPersisted(withCheckout({ quote }), NOW);
      expect(restored?.checkout.quote, JSON.stringify(quote)).toBeNull();
      expect(restored?.checkout.quotedFor, JSON.stringify(quote)).toBeNull();
      expect(restored?.checkout.step).toBe('review');
      expect(restored?.payment.cardToken).toBe('tok_1');
    }
    expect(readPersisted(withCheckout({ quote: null, quotedFor: null }), NOW)?.checkout.quote).toBe(
      null,
    );
  });

  it('keeps only the known keys of the quote and its items', () => {
    const restored = readPersisted(
      withCheckout({
        quote: { ...storedQuote, extra: 1, items: [{ ...storedQuote.items[0], extra: 2 }] },
      }),
      NOW,
    );
    expect(restored?.checkout.quote).toEqual(storedQuote);
  });

  it('accepts a null card meta and a final status', () => {
    const raw = JSON.stringify({
      ...base,
      checkout: { ...base.checkout, cardMeta: null, step: 'card' },
      payment: { ...base.payment, transactionId: 't1', reference: 'R', status: 'APPROVED' },
    });
    const restored = readPersisted(raw, NOW);
    expect(restored?.checkout.cardMeta).toBeNull();
    expect(restored?.payment.status).toBe('APPROVED');
  });

  it('an expired flow keeps only the payment-resolution subset, never the card secrets', () => {
    const expired = new Date(NOW.getTime() + FLOW_TTL_MS + 1);
    const attempt = readPersisted(
      withPayment({ payAttempted: true, transactionId: 't1', status: 'PENDING' }),
      expired,
    );
    expect(attempt).toEqual({
      checkout: { delivery, cardMeta: { brand: 'VISA', last4: '4242', installments: 3 } },
      payment: {
        transactionId: 't1',
        status: 'PENDING',
        payAttempted: true,
        idempotencyKey: 'k1',
        cardToken: 'tok_1',
      },
    });
    expect(JSON.stringify(attempt)).not.toMatch(/"(number|cvc|expiry)"/);
    expect(readPersisted(withPayment({ transactionId: 't1', status: 'PENDING' }), expired)).toEqual(
      { checkout: {}, payment: { transactionId: 't1', status: 'PENDING' } },
    );
    expect(readPersisted(withPayment({ payAttempted: true }), expired)?.payment).not.toHaveProperty(
      'transactionId',
    );
    expect(readPersisted(withPayment({ transactionId: 't1', status: 'DECLINED' }), expired)).toBe(
      null,
    );
    expect(readPersisted(rawAt(NOW), expired)).toBeNull();
    expect(readPersisted(JSON.stringify({ ...base, savedAt: 'ayer' }), NOW)).toBeNull();
  });

  it('ignores a v1 payload, under either key', () => {
    expect(readPersisted(rawV1At(NOW), NOW)).toBeNull();
    expect(readPersisted(JSON.stringify({ ...base, version: 1 }), NOW)).toBeNull();
    for (const key of [STORAGE_KEY, 'pixel-coffee:v1']) {
      const { store } = aStore({ storage: memoryStorage({ [key]: rawV1At(NOW) }) });
      expect(store.state.checkout.step, key).toBe('delivery');
      expect(store.state.checkout.delivery.email, key).toBe('');
      expect(store.state.payment.cardToken, key).toBeNull();
    }
  });

  it('restore ignores extra keys and never overwrites live module state', () => {
    const raw = JSON.stringify({
      ...base,
      checkout: {
        ...base.checkout,
        card: null,
        quoting: true,
        cartEmptied: true,
        quoteError: 'x',
        delivery: { ...delivery, extra: 'x', acceptedTerms: true },
        completed: { delivery: true, card: true, review: true },
      },
      payment: { ...base.payment, busy: 'paying', polling: 'polling', acceptance: { a: 1 } },
    });
    const restored = readPersisted(raw, NOW);
    expect(Object.keys(restored?.checkout ?? {}).sort()).toEqual([
      'acceptedTerms',
      'cardMeta',
      'completed',
      'delivery',
      'quote',
      'quotedFor',
      'step',
    ]);
    expect(Object.keys(restored?.payment ?? {}).sort()).toEqual([
      'cardToken',
      'idempotencyKey',
      'payAttempted',
      'reference',
      'status',
      'transactionId',
    ]);
    expect(restored?.checkout.delivery).toEqual(delivery);
    expect(restored?.checkout.completed).toEqual({ delivery: true, card: true });
    const { store } = aStore({ storage: memoryStorage({ [STORAGE_KEY]: raw }) });
    expect(store.state.checkout.card.number).toBe('');
    expect(store.state.checkout.quoting).toBe(false);
    expect(store.state.checkout.cartEmptied).toBe(false);
    expect(store.state.checkout.quoteError).toBeNull();
    expect(store.state.payment.busy).toBeNull();
    expect(store.state.payment.polling).toBe('idle');
    expect(store.state.payment.acceptance).toBeNull();
  });
});
