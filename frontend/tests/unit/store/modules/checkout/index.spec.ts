import { fakeApi } from '@tests/support/factories/api.fake';
import { anApiError, anOutOfStockError } from '@tests/support/factories/api-error.factory';
import { aProduct } from '@tests/support/factories/product.factory';
import { aQuote } from '@tests/support/factories/quote.factory';
import { aStore } from '@tests/support/factories/store.factory';
import { fakeTokenizer } from '@tests/support/factories/tokenizer.fake';
import { atCard, atReview, inCart, payDelivery, validCard } from '@tests/support/pay-flow.fixtures';
import { describe, expect, it, vi } from 'vitest';
import { quoteKey } from '@/domain/checkout/quote-key';
import { NetworkError } from '@/services/api/network.error';
import type { Quote } from '@/services/types/quote';

function pendingQuote() {
  let release: (quote: Quote) => void = () => undefined;
  const promise = new Promise<Quote>((resolve) => {
    release = resolve;
  });
  return { promise, release: (quote: Quote = aQuote()) => release(quote) };
}

describe('checkout module state', () => {
  it('starts at the delivery step with nothing completed', () => {
    const { store } = aStore();
    const { card: _card, ...checkout } = store.state.checkout;
    expect(checkout).toEqual({
      step: 'delivery',
      completed: { delivery: false, card: false },
      delivery: {
        fullName: '',
        email: '',
        phone: '',
        cityCode: '',
        addressLine: '',
        addressDetail: '',
      },
      deliveryTouched: {},
      deliverySubmitted: false,
      serverErrors: {},
      acceptedTerms: false,
      termsTouched: false,
      cardMeta: null,
      quote: null,
      quotedFor: null,
      quoteError: null,
      quoting: false,
      cartEmptied: false,
    });
  });
});

describe('step gating', () => {
  it('opens the card step only after the delivery is completed', async () => {
    const { store } = await inCart();
    expect(store.getters['checkout/canOpen']('delivery')).toBe(true);
    expect(store.getters['checkout/canOpen']('card')).toBe(false);
    expect(await store.dispatch('checkout/openStep', 'card')).toBe(false);
    expect(store.state.checkout.step).toBe('delivery');
    await store.dispatch('checkout/updateDelivery', payDelivery);
    await store.dispatch('checkout/completeDelivery');
    expect(store.getters['checkout/canOpen']('card')).toBe(true);
    await store.dispatch('checkout/openStep', 'delivery');
    expect(store.state.checkout.step).toBe('delivery');
    expect(await store.dispatch('checkout/openStep', 'card')).toBe(true);
    expect(store.state.checkout.step).toBe('card');
  });

  it('opens the review only with the delivery and card completed and a token', async () => {
    const { store } = await atCard();
    expect(store.getters['checkout/canOpen']('review')).toBe(false);
    store.commit('checkout/SET_COMPLETED', { card: true });
    expect(store.getters['checkout/canOpen']('review')).toBe(false);
    store.commit('payment/SET_CARD_TOKEN', 'tok_1');
    expect(store.getters['checkout/canOpen']('review')).toBe(true);
    store.commit('checkout/SET_COMPLETED', { delivery: false });
    expect(store.getters['checkout/canOpen']('review')).toBe(false);
  });

  it('opening the review goes through enterReview and quotes again', async () => {
    const { store, deps } = await atReview();
    await store.dispatch('checkout/openStep', 'card');
    const calls = vi.mocked(deps.api.quote).mock.calls.length;
    expect(await store.dispatch('checkout/openStep', 'review')).toBe(true);
    expect(store.state.checkout.step).toBe('review');
    expect(deps.api.quote).toHaveBeenCalledTimes(calls + 1);
  });
});

describe('delivery step', () => {
  it('completeDelivery with invalid data marks the form submitted and stays', async () => {
    const { store } = await inCart();
    expect(await store.dispatch('checkout/completeDelivery')).toBe(false);
    expect(store.state.checkout.deliverySubmitted).toBe(true);
    expect(store.state.checkout.completed.delivery).toBe(false);
    expect(store.state.checkout.step).toBe('delivery');
  });

  it('completeDelivery with valid data and no card goes to the card step', async () => {
    const { store } = await inCart();
    await store.dispatch('checkout/updateDelivery', payDelivery);
    expect(await store.dispatch('checkout/completeDelivery')).toBe(true);
    expect(store.state.checkout.completed.delivery).toBe(true);
    expect(store.state.checkout.step).toBe('card');
  });

  it('completeDelivery goes straight to the review when the card is completed and tokenized', async () => {
    const { store, deps } = await atReview();
    await store.dispatch('checkout/editStep', 'delivery');
    const calls = vi.mocked(deps.api.quote).mock.calls.length;
    expect(await store.dispatch('checkout/completeDelivery')).toBe(true);
    expect(store.state.checkout.step).toBe('review');
    expect(deps.api.quote).toHaveBeenCalledTimes(calls + 1);
  });

  it('touchDelivery reveals only touched errors until the form is submitted', async () => {
    const { store } = await inCart();
    expect(store.getters['checkout/visibleDeliveryErrors']).toEqual({});
    await store.dispatch('checkout/touchDelivery', 'email');
    expect(Object.keys(store.getters['checkout/visibleDeliveryErrors'])).toEqual(['email']);
    store.commit('checkout/SET_DELIVERY_SUBMITTED', true);
    expect(Object.keys(store.getters['checkout/visibleDeliveryErrors']).length).toBeGreaterThan(1);
  });

  it('updateDelivery clears the server error of each patched field', async () => {
    const { store } = await inCart();
    store.commit('checkout/SET_SERVER_ERRORS', { email: 'Malo', phone: 'Malo' });
    await store.dispatch('checkout/updateDelivery', { email: 'otro@example.com' });
    expect(store.state.checkout.serverErrors).toEqual({ phone: 'Malo' });
    expect(store.getters['checkout/visibleDeliveryErrors'].phone).toBe('Malo');
  });
});

describe('quotes', () => {
  it('a city change quotes the cart for that city without a cancellation signal', async () => {
    const { store, deps } = await inCart({
      items: [
        { productId: 'p1', quantity: 2 },
        { productId: 'p2', quantity: 1 },
      ],
      products: [aProduct(), aProduct({ id: 'p2', slug: 'bruma', name: 'Bruma' })],
    });
    await store.dispatch('checkout/updateDelivery', payDelivery);
    expect(deps.api.quote).toHaveBeenCalledTimes(1);
    const [request, options] = vi.mocked(deps.api.quote).mock.calls[0];
    expect(request).toEqual({
      items: [
        { productId: 'p1', quantity: 2 },
        { productId: 'p2', quantity: 1 },
      ],
      cityCode: 'BOG',
    });
    expect(options?.signal).toBeUndefined();
    expect(store.state.checkout.quote?.totalInCents).toBe(10500000);
    expect(store.state.checkout.quotedFor).toBe(quoteKey(request.items, 'BOG'));
    expect(store.getters['checkout/quoteFresh']).toBe(true);
  });

  it('other delivery fields and the same city do not quote', async () => {
    const { store, deps } = await inCart();
    await store.dispatch('checkout/updateDelivery', { fullName: 'Ana', email: 'a@b.co' });
    expect(deps.api.quote).not.toHaveBeenCalled();
    await store.dispatch('checkout/updateDelivery', { cityCode: 'BOG' });
    await store.dispatch('checkout/updateDelivery', { cityCode: 'BOG', addressLine: 'Calle 9' });
    expect(deps.api.quote).toHaveBeenCalledTimes(1);
  });

  it('requestQuote without a city does not call the API', async () => {
    const { store, deps } = await inCart();
    await store.dispatch('checkout/requestQuote');
    expect(deps.api.quote).not.toHaveBeenCalled();
    expect(store.state.checkout.quote).toBeNull();
    expect(store.state.checkout.quoting).toBe(false);
  });

  it('marks quoting while the quote is pending', async () => {
    const pending = pendingQuote();
    const { store } = await inCart({
      deps: { api: fakeApi({ quote: vi.fn().mockReturnValue(pending.promise) }) },
    });
    const done = store.dispatch('checkout/updateDelivery', payDelivery);
    expect(store.state.checkout.quoting).toBe(true);
    pending.release();
    await done;
    expect(store.state.checkout.quoting).toBe(false);
  });

  it('changing the city makes the quote stale until the new one arrives', async () => {
    const pending = pendingQuote();
    const quote = vi.fn().mockResolvedValueOnce(aQuote()).mockReturnValueOnce(pending.promise);
    const { store } = await inCart({ deps: { api: fakeApi({ quote }) } });
    await store.dispatch('checkout/updateDelivery', payDelivery);
    expect(store.getters['checkout/quoteFresh']).toBe(true);
    const done = store.dispatch('checkout/updateDelivery', { cityCode: 'MDE' });
    expect(store.getters['checkout/quoteFresh']).toBe(false);
    pending.release(aQuote({ cityCode: 'MDE' }));
    await done;
    expect(store.getters['checkout/quoteFresh']).toBe(true);
  });

  it('changing the cart makes the quote stale', async () => {
    const { store } = await inCart();
    await store.dispatch('checkout/updateDelivery', payDelivery);
    expect(store.getters['checkout/quoteFresh']).toBe(true);
    await store.dispatch('cart/setQuantity', { productId: 'p1', quantity: 1 });
    expect(store.getters['checkout/quoteFresh']).toBe(false);
  });

  it('the same items in another order keep the quote fresh', async () => {
    const products = [aProduct(), aProduct({ id: 'p2', slug: 'bruma' })];
    const { store } = await inCart({
      products,
      items: [
        { productId: 'p1', quantity: 1 },
        { productId: 'p2', quantity: 1 },
      ],
    });
    await store.dispatch('checkout/updateDelivery', payDelivery);
    store.commit('cart/SET_ITEMS', [
      { productId: 'p2', quantity: 1 },
      { productId: 'p1', quantity: 1 },
    ]);
    expect(store.getters['checkout/quoteFresh']).toBe(true);
  });

  it('a late answer of an older quote is discarded', async () => {
    const first = pendingQuote();
    const second = pendingQuote();
    const quote = vi.fn().mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    const { store } = await inCart({ deps: { api: fakeApi({ quote }) } });
    const one = store.dispatch('checkout/updateDelivery', payDelivery);
    const two = store.dispatch('checkout/updateDelivery', { cityCode: 'MDE' });
    second.release(aQuote({ cityCode: 'MDE', totalInCents: 2 }));
    await two;
    expect(store.state.checkout.quoting).toBe(false);
    first.release(aQuote({ totalInCents: 1 }));
    await one;
    expect(store.state.checkout.quote?.totalInCents).toBe(2);
    expect(store.getters['checkout/quoteFresh']).toBe(true);
    expect(store.state.checkout.quoting).toBe(false);
  });

  it('a failed quote clears the quote and shows the dictionary text', async () => {
    const quote = vi
      .fn()
      .mockResolvedValueOnce(aQuote())
      .mockRejectedValueOnce(anApiError(429, 'RATE_LIMITED', {}, 'otro texto'))
      .mockRejectedValueOnce(anApiError(500, 'INTERNAL_ERROR', {}, 'Ocurrió un error inesperado'));
    const { store } = await inCart({ deps: { api: fakeApi({ quote }) } });
    await store.dispatch('checkout/updateDelivery', payDelivery);
    await store.dispatch('checkout/requestQuote');
    expect(store.state.checkout.quote).toBeNull();
    expect(store.state.checkout.quotedFor).toBeNull();
    expect(store.state.checkout.quoteError).toBe(
      'Demasiadas solicitudes, intenta de nuevo más tarde',
    );
    await store.dispatch('checkout/requestQuote');
    expect(store.state.checkout.quoteError).toBe('No pudimos calcular el total. Intenta de nuevo.');
  });

  it('a successful quote clears an earlier quote error', async () => {
    const quote = vi.fn().mockRejectedValueOnce(new NetworkError()).mockResolvedValueOnce(aQuote());
    const { store } = await inCart({ deps: { api: fakeApi({ quote }) } });
    await store.dispatch('checkout/updateDelivery', payDelivery);
    expect(store.state.checkout.quoteError).not.toBeNull();
    await store.dispatch('checkout/requestQuote');
    expect(store.state.checkout.quoteError).toBeNull();
    expect(store.getters['checkout/quoteFresh']).toBe(true);
  });
});

describe('quote OUT_OF_STOCK', () => {
  it('adjusts the cart with the shortages, queues the notice and quotes once more', async () => {
    const quote = vi
      .fn()
      .mockRejectedValueOnce(anOutOfStockError([{ productId: 'p1', requested: 3, available: 1 }]))
      .mockResolvedValueOnce(aQuote());
    const { store } = await inCart({
      deps: { api: fakeApi({ quote }) },
      items: [{ productId: 'p1', quantity: 3 }],
    });
    await store.dispatch('checkout/updateDelivery', payDelivery);
    expect(store.state.cart.items).toEqual([{ productId: 'p1', quantity: 1 }]);
    expect(store.state.ui.pendingNotice).toBe('Ajustamos tu carrito: Aurora bajó a 1 copia.');
    expect(quote).toHaveBeenCalledTimes(2);
    expect(quote.mock.calls[1][0]).toEqual({
      items: [{ productId: 'p1', quantity: 1 }],
      cityCode: 'BOG',
    });
    expect(store.getters['checkout/quoteFresh']).toBe(true);
    expect(store.state.checkout.quoteError).toBeNull();
    expect(store.state.checkout.cartEmptied).toBe(false);
  });

  it('sets cartEmptied without quoting again when the cart ends empty', async () => {
    const quote = vi
      .fn()
      .mockRejectedValue(anOutOfStockError([{ productId: 'p1', requested: 2, available: 0 }]));
    const { store } = await inCart({ deps: { api: fakeApi({ quote }) } });
    await store.dispatch('checkout/updateDelivery', payDelivery);
    expect(store.state.cart.items).toEqual([]);
    expect(store.state.checkout.cartEmptied).toBe(true);
    expect(store.state.ui.pendingNotice).toBe('Ajustamos tu carrito: Aurora se agotó.');
    expect(quote).toHaveBeenCalledTimes(1);
  });

  it('quotes only once more and keeps the error when the stock keeps falling', async () => {
    const quote = vi
      .fn()
      .mockRejectedValueOnce(anOutOfStockError([{ productId: 'p1', requested: 3, available: 2 }]))
      .mockRejectedValueOnce(anOutOfStockError([{ productId: 'p1', requested: 2, available: 1 }]));
    const { store } = await inCart({
      deps: { api: fakeApi({ quote }) },
      items: [{ productId: 'p1', quantity: 3 }],
    });
    await store.dispatch('checkout/updateDelivery', payDelivery);
    expect(quote).toHaveBeenCalledTimes(2);
    expect(store.state.cart.items).toEqual([{ productId: 'p1', quantity: 1 }]);
    expect(store.state.checkout.quote).toBeNull();
    expect(store.state.checkout.quoteError).toBe('No hay suficientes copias disponibles');
  });

  it('queues the quote fallback when the shortages change nothing', async () => {
    const quote = vi.fn().mockRejectedValueOnce(anOutOfStockError([])).mockResolvedValue(aQuote());
    const { store } = await inCart({ deps: { api: fakeApi({ quote }) } });
    await store.dispatch('checkout/updateDelivery', payDelivery);
    expect(store.state.ui.pendingNotice).toBe('No hay suficientes copias disponibles');
    expect(quote).toHaveBeenCalledTimes(2);
  });

  it('an empty cart sets cartEmptied and never quotes, and clearCartEmptied resets it', async () => {
    const { store, deps } = aStore();
    await store.dispatch('checkout/updateDelivery', payDelivery);
    expect(deps.api.quote).not.toHaveBeenCalled();
    expect(store.state.checkout.cartEmptied).toBe(true);
    await store.dispatch('checkout/clearCartEmptied');
    expect(store.state.checkout.cartEmptied).toBe(false);
  });
});

describe('card step', () => {
  it('reviewOrder without the terms touches them and does not tokenize', async () => {
    const { store, deps } = await atCard();
    await store.dispatch('checkout/card/update', validCard);
    expect(store.getters['checkout/termsError']).toBe('Debes aceptar los términos para continuar');
    expect(await store.dispatch('checkout/reviewOrder')).toBe(false);
    expect(store.state.checkout.termsTouched).toBe(true);
    expect(deps.tokenizer.tokenize).not.toHaveBeenCalled();
    expect(store.state.checkout.step).toBe('card');
  });

  it('setTerms and touchTerms update the terms', async () => {
    const { store } = aStore();
    await store.dispatch('checkout/touchTerms');
    expect(store.state.checkout.termsTouched).toBe(true);
    await store.dispatch('checkout/setTerms', true);
    expect(store.state.checkout.acceptedTerms).toBe(true);
    expect(store.getters['checkout/termsError']).toBeUndefined();
  });

  it('reviewOrder tokenizes, quotes again, completes the card, creates the key and opens the review', async () => {
    const calls: string[] = [];
    const tokenize = vi.fn().mockImplementation(async () => {
      calls.push('tokenize');
      return { token: 'tok_1', brand: 'VISA', lastFour: '4242' };
    });
    const quote = vi.fn().mockImplementation(async () => {
      calls.push('quote');
      return aQuote();
    });
    const { store } = await atCard({
      deps: { api: fakeApi({ quote }), tokenizer: fakeTokenizer({ tokenize }) },
    });
    calls.length = 0;
    await store.dispatch('checkout/card/update', validCard);
    await store.dispatch('checkout/setTerms', true);
    expect(await store.dispatch('checkout/reviewOrder')).toBe(true);
    expect(calls).toEqual(['tokenize', 'quote']);
    expect(store.state.checkout.completed).toEqual({ delivery: true, card: true });
    expect(store.state.checkout.step).toBe('review');
    expect(store.state.checkout.cardMeta).toEqual({
      brand: 'VISA',
      last4: '4242',
      installments: 3,
    });
    expect(store.state.payment.cardToken).toBe('tok_1');
    expect(store.state.payment.idempotencyKey).toBe('id-1');
  });

  it('reviewOrder stays on the card step when the card is invalid or rejected', async () => {
    const tokenize = vi.fn().mockRejectedValue(new NetworkError());
    const { store, deps } = await atCard({ deps: { tokenizer: fakeTokenizer({ tokenize }) } });
    await store.dispatch('checkout/setTerms', true);
    expect(await store.dispatch('checkout/reviewOrder')).toBe(false);
    expect(tokenize).not.toHaveBeenCalled();
    await store.dispatch('checkout/card/update', validCard);
    const quotes = vi.mocked(deps.api.quote).mock.calls.length;
    expect(await store.dispatch('checkout/reviewOrder')).toBe(false);
    expect(tokenize).toHaveBeenCalledTimes(1);
    expect(deps.api.quote).toHaveBeenCalledTimes(quotes);
    expect(store.state.checkout.step).toBe('card');
    expect(store.state.checkout.completed.card).toBe(false);
  });

  it('reviewOrder stays on the card step without a key when the quote fails', async () => {
    const quote = vi.fn().mockResolvedValueOnce(aQuote()).mockRejectedValueOnce(new NetworkError());
    const { store } = await atCard({ deps: { api: fakeApi({ quote }) } });
    await store.dispatch('checkout/card/update', validCard);
    await store.dispatch('checkout/setTerms', true);
    expect(await store.dispatch('checkout/reviewOrder')).toBe(false);
    expect(store.state.checkout.step).toBe('card');
    expect(store.state.checkout.completed.card).toBe(false);
    expect(store.state.payment.cardToken).toBe('tok_1');
    expect(store.state.payment.idempotencyKey).toBeNull();
    expect(store.state.checkout.quoteError).toBe('No pudimos calcular el total. Intenta de nuevo.');
  });

  it('reviewOrder does nothing before the delivery is completed', async () => {
    const { store, deps } = await inCart();
    await store.dispatch('checkout/setTerms', true);
    await store.dispatch('checkout/card/update', validCard);
    expect(await store.dispatch('checkout/reviewOrder')).toBe(false);
    expect(deps.tokenizer.tokenize).not.toHaveBeenCalled();
  });
});

describe('review step', () => {
  it('enterReview always quotes again, even with a fresh quote', async () => {
    const { store, deps } = await atReview();
    expect(store.getters['checkout/quoteFresh']).toBe(true);
    const calls = vi.mocked(deps.api.quote).mock.calls.length;
    expect(await store.dispatch('checkout/enterReview')).toBe(true);
    expect(deps.api.quote).toHaveBeenCalledTimes(calls + 1);
    expect(store.state.checkout.step).toBe('review');
    expect(store.state.payment.idempotencyKey).toBe('id-1');
  });

  it('enterReview stays on the review with the error when the quote fails', async () => {
    const { store, deps } = await atReview();
    vi.mocked(deps.api.quote).mockRejectedValueOnce(new NetworkError());
    expect(await store.dispatch('checkout/enterReview')).toBe(false);
    expect(store.state.checkout.step).toBe('review');
    expect(store.getters['checkout/quoteFresh']).toBe(false);
    expect(store.state.checkout.quoteError).toBe('No pudimos calcular el total. Intenta de nuevo.');
  });

  it('enterReview falls back to the furthest step it can open', async () => {
    const { store, deps } = await atCard();
    store.commit('checkout/SET_STEP', 'review');
    const calls = vi.mocked(deps.api.quote).mock.calls.length;
    expect(await store.dispatch('checkout/enterReview')).toBe(false);
    expect(store.state.checkout.step).toBe('card');
    expect(deps.api.quote).toHaveBeenCalledTimes(calls);
    store.commit('checkout/SET_COMPLETED', { delivery: false });
    store.commit('checkout/SET_STEP', 'review');
    await store.dispatch('checkout/enterReview');
    expect(store.state.checkout.step).toBe('delivery');
  });
});

describe('editing a done step', () => {
  it('editing the delivery after the review keeps the token, the card and the key', async () => {
    const { store } = await atReview();
    await store.dispatch('checkout/editStep', 'delivery');
    const { checkout, payment } = store.state;
    expect(checkout.step).toBe('delivery');
    expect(checkout.completed).toEqual({ delivery: false, card: true });
    expect(checkout.cardMeta?.last4).toBe('4242');
    expect(payment.cardToken).toBe('tok_1');
    expect(payment.idempotencyKey).toBe('id-1');
    expect(store.getters['checkout/canOpen']('card')).toBe(false);
  });

  it('editing the card clears the token, the card meta and the key', async () => {
    const { store } = await atReview();
    expect(await store.dispatch('checkout/editStep', 'card')).toBe(true);
    const { checkout, payment } = store.state;
    expect(checkout.step).toBe('card');
    expect(checkout.completed).toEqual({ delivery: true, card: false });
    expect(checkout.cardMeta).toBeNull();
    expect(payment.cardToken).toBeNull();
    expect(payment.idempotencyKey).toBeNull();
    expect(store.getters['checkout/canOpen']('review')).toBe(false);
  });

  it('editing the card changes nothing while a payment attempt is unanswered', async () => {
    const { store } = await atReview();
    store.commit('payment/SET_PAY_ATTEMPTED', true);
    expect(await store.dispatch('checkout/editStep', 'card')).toBe(false);
    expect(store.state.checkout.step).toBe('review');
    expect(store.state.checkout.completed.card).toBe(true);
    expect(store.state.payment.cardToken).toBe('tok_1');
    expect(store.state.payment.idempotencyKey).toBe('id-1');
  });

  it('editing or changing the delivery changes nothing while a payment attempt is unanswered', async () => {
    const { store, deps } = await atReview();
    store.commit('payment/SET_PAY_ATTEMPTED', true);
    const quotes = vi.mocked(deps.api.quote).mock.calls.length;
    expect(await store.dispatch('checkout/editStep', 'delivery')).toBe(false);
    await store.dispatch('checkout/updateDelivery', { cityCode: 'MDE', email: 'otra@example.com' });
    const { checkout } = store.state;
    expect(checkout.step).toBe('review');
    expect(checkout.completed).toEqual({ delivery: true, card: true });
    expect(checkout.delivery).toEqual(payDelivery);
    expect(deps.api.quote).toHaveBeenCalledTimes(quotes);
    expect(store.getters['checkout/quoteFresh']).toBe(true);
  });

  it('editing the card is refused before the delivery is completed', async () => {
    const { store } = await inCart();
    expect(await store.dispatch('checkout/editStep', 'card')).toBe(false);
    expect(store.state.checkout.step).toBe('delivery');
  });

  it('editing the review opens it through enterReview', async () => {
    const { store, deps } = await atReview();
    await store.dispatch('checkout/openStep', 'card');
    const calls = vi.mocked(deps.api.quote).mock.calls.length;
    expect(await store.dispatch('checkout/editStep', 'review')).toBe(true);
    expect(store.state.checkout.step).toBe('review');
    expect(deps.api.quote).toHaveBeenCalledTimes(calls + 1);
  });
});

describe('resetFlow', () => {
  it('clears the progress, the card and the payment and keeps the delivery data', async () => {
    const { store } = await atReview();
    await store.dispatch('checkout/touchDelivery', 'email');
    store.commit('checkout/SET_CART_EMPTIED', true);
    expect(await store.dispatch('checkout/resetFlow')).toBe(true);
    const { checkout, payment } = store.state;
    expect(checkout.step).toBe('delivery');
    expect(checkout.completed).toEqual({ delivery: false, card: false });
    expect(checkout.delivery).toEqual(payDelivery);
    expect(checkout.acceptedTerms).toBe(false);
    expect(checkout.quote).toBeNull();
    expect(checkout.quotedFor).toBeNull();
    expect(checkout.cardMeta).toBeNull();
    expect(checkout.cartEmptied).toBe(false);
    expect(checkout.deliveryTouched).toEqual({});
    expect(checkout.card.holder).toBe('');
    expect(payment.cardToken).toBeNull();
    expect(payment.idempotencyKey).toBeNull();
  });

  it('is refused while a payment attempt is unanswered', async () => {
    const { store } = await atReview();
    store.commit('payment/SET_PAY_ATTEMPTED', true);
    expect(await store.dispatch('checkout/resetFlow')).toBe(false);
    expect(store.state.payment.idempotencyKey).toBe('id-1');
    expect(store.state.checkout.step).toBe('review');
  });

  it('is refused while the current transaction is not final and allowed once it is', async () => {
    const { store } = await atReview();
    store.commit('payment/ADOPT_TRANSACTION', 't2');
    store.commit('payment/SET_STATUS', 'PENDING');
    expect(await store.dispatch('checkout/resetFlow')).toBe(false);
    expect(store.state.payment.transactionId).toBe('t2');
    expect(store.state.payment.idempotencyKey).toBe('id-1');
    store.commit('payment/SET_STATUS', 'APPROVED');
    expect(await store.dispatch('checkout/resetFlow')).toBe(true);
    expect(store.state.payment.transactionId).toBeNull();
  });
});
