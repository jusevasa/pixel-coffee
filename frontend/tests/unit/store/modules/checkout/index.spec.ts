import { fakeApi } from '@tests/support/factories/api.fake';
import { anApiError } from '@tests/support/factories/api-error.factory';
import { aProduct } from '@tests/support/factories/product.factory';
import { aQuote } from '@tests/support/factories/quote.factory';
import { aStore } from '@tests/support/factories/store.factory';
import { aTransactionView } from '@tests/support/factories/transaction-view.factory';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/services/api/api.error';
import { NetworkError } from '@/services/api/network.error';

const validDelivery = {
  fullName: 'Ana Pérez',
  email: 'ana@example.com',
  phone: '3001234567',
  cityCode: 'BOG',
  addressLine: 'Calle 1 # 2-3',
  addressDetail: '',
  acceptedTerms: true,
};

const token = 'tok_1';

async function ready(overrides = {}) {
  const ctx = aStore(overrides);
  const product = aProduct();
  await ctx.store.dispatch('catalog/fetchProducts');
  await ctx.store.dispatch('checkout/selectProduct', product);
  return { ...ctx, product };
}

describe('checkout module', () => {
  it('setQuantity clamps between 1 and maxQuantity', async () => {
    const { store } = aStore();
    const product = aProduct({ stock: 2 });
    store.commit('catalog/UPSERT_PRODUCT', product);
    await store.dispatch('checkout/selectProduct', product);
    await store.dispatch('checkout/setQuantity', 5);
    expect(store.state.checkout.quantity).toBe(2);
    await store.dispatch('checkout/setQuantity', 0);
    expect(store.state.checkout.quantity).toBe(1);
    expect(store.getters['checkout/maxQuantity']).toBe(2);
  });

  it('selectProduct with another product resets the step and clears quote and errors, the same product keeps them', async () => {
    const { store } = aStore();
    const first = aProduct();
    store.commit('catalog/UPSERT_PRODUCT', first);
    await store.dispatch('checkout/selectProduct', first);
    store.commit('checkout/SET_STEP', 'summary');
    store.commit('checkout/SET_QUOTE', aQuote());
    store.commit('checkout/SET_QUOTE_ERROR', 'falló');
    store.commit('checkout/SET_SERVER_ERRORS', { email: 'mal' });
    await store.dispatch('checkout/selectProduct', first);
    expect(store.state.checkout.step).toBe('summary');
    expect(store.state.checkout.quote).not.toBeNull();
    await store.dispatch('checkout/selectProduct', aProduct({ id: 'p2', slug: 'otra' }));
    expect(store.state.checkout.step).toBe('product');
    expect(store.state.checkout.quote).toBeNull();
    expect(store.state.checkout.quoteError).toBeNull();
    expect(store.state.checkout.serverErrors).toEqual({});
  });

  it('selectProduct with another product closes the details dialog, the same product keeps it open', async () => {
    const { store } = aStore();
    const first = aProduct();
    store.commit('catalog/UPSERT_PRODUCT', first);
    await store.dispatch('checkout/selectProduct', first);
    await store.dispatch('checkout/startDetails');
    await store.dispatch('checkout/selectProduct', first);
    expect(store.state.ui.detailsOpen).toBe(true);
    await store.dispatch('checkout/selectProduct', aProduct({ id: 'p2', slug: 'otra' }));
    expect(store.state.ui.detailsOpen).toBe(false);
    expect(store.state.checkout.step).toBe('product');
  });

  it('maxQuantity caps at 5 and the product getter falls back to current', async () => {
    const { store } = aStore();
    const product = aProduct({ stock: 9 });
    store.commit('catalog/UPSERT_PRODUCT', product);
    await store.dispatch('checkout/selectProduct', product);
    expect(store.getters['checkout/maxQuantity']).toBe(5);
    expect(store.getters['checkout/product']).toEqual(product);
  });

  it('selectProduct resets quantity to 1 when the product changes and keeps it when it is the same', async () => {
    const { store } = aStore();
    const first = aProduct();
    store.commit('catalog/UPSERT_PRODUCT', first);
    await store.dispatch('checkout/selectProduct', first);
    await store.dispatch('checkout/setQuantity', 3);
    await store.dispatch('checkout/selectProduct', first);
    expect(store.state.checkout.quantity).toBe(3);
    await store.dispatch('checkout/selectProduct', aProduct({ id: 'p2', slug: 'otra' }));
    expect(store.state.checkout.quantity).toBe(1);
  });

  it('startDetails moves to details and opens the dialog', async () => {
    const { store } = await ready();
    await store.dispatch('checkout/startDetails');
    expect(store.state.checkout.step).toBe('details');
    expect(store.state.ui.detailsOpen).toBe(true);
  });

  it('goToSummary with invalid delivery stays in details and marks the delivery tab', async () => {
    const { store, deps } = await ready();
    await store.dispatch('checkout/startDetails');
    await store.dispatch('checkout/goToSummary');
    expect(store.state.checkout.step).toBe('details');
    expect(store.state.ui.detailsTab).toBe('delivery');
    expect(store.state.checkout.deliverySubmitted).toBe(true);
    expect(deps.api.quote).not.toHaveBeenCalled();
  });

  it('goToSummary without a card token stays in details on the card tab', async () => {
    const { store } = await ready();
    await store.dispatch('checkout/updateDelivery', validDelivery);
    await store.dispatch('checkout/startDetails');
    await store.dispatch('ui/setDetailsTab', 'delivery');
    await store.dispatch('checkout/goToSummary');
    expect(store.state.checkout.step).toBe('details');
    expect(store.state.ui.detailsTab).toBe('card');
  });

  it('goToSummary with valid delivery and a card token fetches the quote and moves to summary', async () => {
    const { store, deps } = await ready();
    await store.dispatch('checkout/updateDelivery', validDelivery);
    store.commit('payment/SET_CARD_TOKEN', token);
    await store.dispatch('checkout/startDetails');
    await store.dispatch('checkout/goToSummary');
    expect(deps.api.quote).toHaveBeenCalledWith({
      items: [{ productId: 'p1', quantity: 1 }],
      cityCode: 'BOG',
    });
    expect(store.state.checkout.step).toBe('summary');
    expect(store.state.checkout.quote?.totalInCents).toBe(10500000);
  });

  it('goToSummary requests the quote without a cancellation signal', async () => {
    const { store, deps } = await ready();
    await store.dispatch('checkout/updateDelivery', validDelivery);
    store.commit('payment/SET_CARD_TOKEN', token);
    await store.dispatch('checkout/goToSummary');
    expect(vi.mocked(deps.api.quote).mock.calls[0][1]?.signal).toBeUndefined();
  });

  it('entering the summary creates one idempotency key', async () => {
    const { store } = await ready();
    await store.dispatch('checkout/updateDelivery', validDelivery);
    store.commit('payment/SET_CARD_TOKEN', token);
    await store.dispatch('checkout/goToSummary');
    expect(store.state.payment.idempotencyKey).toBe('id-1');
    await store.dispatch('checkout/editDetails');
    await store.dispatch('checkout/goToSummary');
    expect(store.state.payment.idempotencyKey).toBe('id-1');
  });

  it('goToSummary keeps the user in details with quoteError when the quote fails', async () => {
    const quote = vi
      .fn()
      .mockRejectedValueOnce(new ApiError(409, 'OUT_OF_STOCK', 'Sin stock', {}))
      .mockRejectedValueOnce(new Error('boom'));
    const { store } = await ready({ api: fakeApi({ quote }) });
    await store.dispatch('checkout/updateDelivery', validDelivery);
    store.commit('payment/SET_CARD_TOKEN', token);
    expect(store.state.checkout.step).toBe('product');
    await store.dispatch('checkout/goToSummary');
    expect(store.state.checkout.step).toBe('details');
    expect(store.state.checkout.quoteError).toBe('No hay suficientes copias disponibles');
    await store.dispatch('checkout/goToSummary');
    expect(store.state.checkout.quoteError).toBe('No pudimos calcular el total. Intenta de nuevo.');
  });

  it('goToSummary shows the quote fallback instead of the backend message for an unmapped code', async () => {
    const quote = vi
      .fn()
      .mockRejectedValue(new ApiError(500, 'INTERNAL_ERROR', 'Ocurrió un error inesperado'));
    const { store } = await ready({ api: fakeApi({ quote }) });
    await store.dispatch('checkout/updateDelivery', validDelivery);
    store.commit('payment/SET_CARD_TOKEN', token);
    await store.dispatch('checkout/goToSummary');
    expect(store.state.checkout.quoteError).toBe('No pudimos calcular el total. Intenta de nuevo.');
  });

  it('goToSummary shows the dictionary text for a rate limited quote', async () => {
    const quote = vi.fn().mockRejectedValue(new ApiError(429, 'RATE_LIMITED', 'otro texto'));
    const { store } = await ready({ api: fakeApi({ quote }) });
    await store.dispatch('checkout/updateDelivery', validDelivery);
    store.commit('payment/SET_CARD_TOKEN', token);
    await store.dispatch('checkout/goToSummary');
    expect(store.state.checkout.quoteError).toBe(
      'Demasiadas solicitudes, intenta de nuevo más tarde',
    );
  });

  it('goToSummary reports a failure loading delivery options', async () => {
    const api = fakeApi({ getDeliveryOptions: vi.fn().mockRejectedValue(new Error('x')) });
    const { store } = await ready({ api });
    await store.dispatch('checkout/goToSummary');
    expect(store.state.checkout.quoteError).toBe('No pudimos calcular el total. Intenta de nuevo.');
    expect(store.state.checkout.step).toBe('product');
  });

  it('touchDelivery reveals only touched errors until the form is submitted', async () => {
    const { store } = await ready();
    await store.dispatch('catalog/fetchDeliveryOptions');
    expect(store.getters['checkout/visibleDeliveryErrors']).toEqual({});
    await store.dispatch('checkout/touchDelivery', 'email');
    expect(Object.keys(store.getters['checkout/visibleDeliveryErrors'])).toEqual(['email']);
    store.commit('checkout/SET_DELIVERY_SUBMITTED', true);
    expect(Object.keys(store.getters['checkout/visibleDeliveryErrors']).length).toBeGreaterThan(1);
  });

  it('backToProduct and setCardMeta update the flow', async () => {
    const { store } = await ready();
    await store.dispatch('checkout/startDetails');
    await store.dispatch('checkout/setCardMeta', { brand: 'VISA', last4: '4242', installments: 1 });
    expect(store.state.checkout.cardMeta?.last4).toBe('4242');
    await store.dispatch('checkout/backToProduct');
    expect(store.state.checkout.step).toBe('product');
    expect(store.state.ui.detailsOpen).toBe(false);
  });

  it('endFlow clears checkout progress, the card submodule and payment, and keeps the delivery draft without acceptedTerms', async () => {
    const { store } = await ready();
    await store.dispatch('checkout/updateDelivery', validDelivery);
    await store.dispatch('checkout/setQuantity', 2);
    await store.dispatch('checkout/touchDelivery', 'email');
    await store.dispatch('checkout/card/update', { number: '4242424242424242', holder: 'Ana' });
    store.commit('payment/SET_CARD_TOKEN', token);
    await store.dispatch('payment/ensureIdempotencyKey');
    await store.dispatch('checkout/goToSummary');
    await store.dispatch('checkout/endFlow');
    const { checkout, payment, ui } = store.state;
    expect(checkout.step).toBe('product');
    expect(checkout.productId).toBeNull();
    expect(checkout.quantity).toBe(1);
    expect(checkout.quote).toBeNull();
    expect(checkout.deliveryTouched).toEqual({});
    expect(checkout.card.number).toBe('');
    expect(checkout.card.holder).toBe('');
    expect(payment.cardToken).toBeNull();
    expect(payment.idempotencyKey).toBeNull();
    expect(checkout.delivery).toEqual({ ...validDelivery, acceptedTerms: false });
    expect(ui.detailsOpen).toBe(false);
  });
});

function seededFlow(overrides = {}) {
  const ctx = aStore(overrides);
  const { store } = ctx;
  store.commit('catalog/UPSERT_PRODUCT', aProduct());
  store.commit('checkout/SET_PRODUCT', { id: 'p1', slug: 'aurora' });
  return ctx;
}

describe('restoreFlow', () => {
  it('restoreFlow refetches the quote for a restored summary', async () => {
    const { store, deps } = seededFlow();
    store.commit('checkout/SET_STEP', 'summary');
    store.commit('payment/SET_CARD_TOKEN', 'tok_1');
    store.commit('payment/SET_IDEMPOTENCY_KEY', 'k1');
    await store.dispatch('checkout/restoreFlow', 'aurora');
    expect(deps.api.quote).toHaveBeenCalledTimes(1);
    expect(store.state.checkout.step).toBe('summary');
    expect(store.state.checkout.quote).not.toBeNull();
    expect(store.state.payment.idempotencyKey).toBe('k1');
  });

  it('restoreFlow falls back to details when the summary has no card token', async () => {
    const { store, deps } = seededFlow();
    store.commit('checkout/SET_STEP', 'summary');
    await store.dispatch('checkout/restoreFlow', 'aurora');
    expect(deps.api.quote).not.toHaveBeenCalled();
    expect(store.state.checkout.step).toBe('details');
    expect(store.state.ui.detailsOpen).toBe(true);
    expect(store.state.ui.detailsTab).toBe('card');
  });

  it('restoreFlow falls back to details on the delivery tab, where the quote error shows, when the quote fails', async () => {
    const api = fakeApi({ quote: vi.fn().mockRejectedValue(anApiError(500, 'HTTP_500')) });
    const { store } = seededFlow({ api });
    store.commit('checkout/SET_STEP', 'summary');
    store.commit('payment/SET_CARD_TOKEN', 'tok_1');
    await store.dispatch('checkout/restoreFlow', 'aurora');
    expect(store.state.checkout.step).toBe('details');
    expect(store.state.ui.detailsOpen).toBe(true);
    expect(store.state.ui.detailsTab).toBe('delivery');
    expect(store.state.checkout.quoteError).toBe('No pudimos calcular el total. Intenta de nuevo.');
  });

  it('restoreFlow opens the dialog for a restored details step', async () => {
    const { store } = seededFlow();
    store.commit('checkout/SET_STEP', 'details');
    await store.dispatch('checkout/restoreFlow', 'aurora');
    expect(store.state.ui.detailsOpen).toBe(true);
  });

  it('restoreFlow does nothing for another product or other steps', async () => {
    const { store } = seededFlow();
    store.commit('checkout/SET_STEP', 'details');
    await store.dispatch('checkout/restoreFlow', 'otra');
    expect(store.state.ui.detailsOpen).toBe(false);
    store.commit('checkout/SET_STEP', 'product');
    await store.dispatch('checkout/restoreFlow', 'aurora');
    expect(store.state.ui.detailsOpen).toBe(false);
    expect(store.state.checkout.step).toBe('product');
  });
});

const delivery = {
  fullName: 'Ana Pérez',
  email: 'ana@example.com',
  phone: '3001234567',
  cityCode: 'BOG',
  addressLine: 'Calle 1 # 2-3',
  addressDetail: '',
  acceptedTerms: true,
};

function interrupted(overrides = {}) {
  const ctx = seededFlow(overrides);
  const { store } = ctx;
  store.commit('checkout/PATCH_DELIVERY', delivery);
  store.commit('checkout/SET_STEP', 'summary');
  store.commit('checkout/SET_CARD_META', { brand: 'VISA', last4: '4242', installments: 1 });
  store.commit('payment/SET_CARD_TOKEN', 'tok_1');
  store.commit('payment/SET_IDEMPOTENCY_KEY', 'k1');
  store.commit('payment/SET_PAY_ATTEMPTED', true);
  return ctx;
}

describe('restoreFlow after an interrupted payment', () => {
  it('restoreFlow replays an attempted payment with the stored key and fresh acceptance tokens instead of quoting', async () => {
    const createTransaction = vi.fn().mockResolvedValue(aTransactionView());
    const { store, deps } = interrupted({ api: fakeApi({ createTransaction }) });
    expect(await store.dispatch('checkout/restoreFlow', 'aurora')).toBe('t1');
    expect(deps.api.quote).not.toHaveBeenCalled();
    expect(deps.api.getAcceptanceTokens).toHaveBeenCalledTimes(1);
    const [input, key] = createTransaction.mock.calls[0];
    expect(key).toBe('k1');
    expect(input.payment.acceptanceToken).toBe('acc');
    expect(input.payment.cardToken).toBe('tok_1');
    expect(store.state.checkout.step).toBe('result');
    expect(store.state.payment.transactionId).toBe('t1');
    expect(store.state.payment.payAttempted).toBe(false);
  });

  it('restoreFlow handles OUT_OF_STOCK on the replay like pay does', async () => {
    const createTransaction = vi.fn().mockRejectedValue(anApiError(409, 'OUT_OF_STOCK'));
    const { store, deps } = interrupted({ api: fakeApi({ createTransaction }) });
    expect(await store.dispatch('checkout/restoreFlow', 'aurora')).toBeNull();
    expect(deps.api.quote).not.toHaveBeenCalled();
    expect(store.state.checkout.step).toBe('product');
    expect(store.state.ui.pendingNotice).toBe(
      'Se agotaron las copias mientras pagabas. Revisa el stock.',
    );
    expect(store.state.payment.payAttempted).toBe(false);
  });

  it('restoreFlow shows the summary with the conflict message when the replay conflicts', async () => {
    const createTransaction = vi.fn().mockRejectedValue(anApiError(422, 'IDEMPOTENCY_CONFLICT'));
    const { store, deps } = interrupted({ api: fakeApi({ createTransaction }) });
    expect(await store.dispatch('checkout/restoreFlow', 'aurora')).toBeNull();
    expect(deps.api.quote).toHaveBeenCalledTimes(1);
    expect(store.state.checkout.step).toBe('summary');
    expect(store.state.checkout.quote).not.toBeNull();
    expect(store.state.payment.error).toBe(
      'Ya enviamos un pago con estos datos. Deja los datos como estaban para continuar.',
    );
    expect(store.state.payment.payAttempted).toBe(false);
  });

  it('restoreFlow falls back to the summary and keeps payAttempted when the replay fails without an answer', async () => {
    const createTransaction = vi.fn().mockRejectedValue(new NetworkError());
    const { store, deps } = interrupted({ api: fakeApi({ createTransaction }) });
    expect(await store.dispatch('checkout/restoreFlow', 'aurora')).toBeNull();
    expect(deps.api.quote).toHaveBeenCalledTimes(1);
    expect(store.state.checkout.step).toBe('summary');
    expect(store.state.payment.error).toBe(
      'No pudimos completar el pago. Puedes intentarlo de nuevo sin riesgo de un doble cobro.',
    );
    expect(store.state.payment.payAttempted).toBe(true);
    expect(store.state.payment.idempotencyKey).toBe('k1');
  });

  it('restoreFlow does not replay without a card token or outside the summary', async () => {
    const { store, deps } = interrupted();
    store.commit('payment/SET_CARD_TOKEN', null);
    await store.dispatch('checkout/restoreFlow', 'aurora');
    expect(deps.api.createTransaction).not.toHaveBeenCalled();
    expect(store.state.checkout.step).toBe('details');
    const other = interrupted();
    other.store.commit('checkout/SET_STEP', 'details');
    await other.store.dispatch('checkout/restoreFlow', 'aurora');
    expect(other.deps.api.createTransaction).not.toHaveBeenCalled();
    expect(other.store.state.ui.detailsOpen).toBe(true);
  });
});
