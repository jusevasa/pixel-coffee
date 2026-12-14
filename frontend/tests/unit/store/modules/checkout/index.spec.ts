import { aProduct, aQuote, aStore, fakeApi } from '@tests/support/factories';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/services/api';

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
    expect(deps.api.quote).toHaveBeenCalledWith({ productId: 'p1', quantity: 1, cityCode: 'BOG' });
    expect(store.state.checkout.step).toBe('summary');
    expect(store.state.checkout.quote?.totalInCents).toBe(10500000);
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
    expect(store.state.checkout.quoteError).toBe('Sin stock');
    await store.dispatch('checkout/goToSummary');
    expect(store.state.checkout.quoteError).toBe('No pudimos calcular el total. Intenta de nuevo.');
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
