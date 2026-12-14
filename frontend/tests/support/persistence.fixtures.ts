import { aProduct } from '@tests/support/factories/product.factory';
import { aStore } from '@tests/support/factories/store.factory';

export const NOW = new Date('2026-12-14T12:00:00Z');

export const delivery = {
  fullName: 'Ana Pérez',
  email: 'ana@example.com',
  phone: '3001234567',
  cityCode: 'BOG',
  addressLine: 'Calle 1 # 2-3',
  addressDetail: '',
  acceptedTerms: true,
};

export async function filledStore(storage: Storage | null = null) {
  const ctx = aStore({ storage });
  const { store } = ctx;
  store.commit('catalog/UPSERT_PRODUCT', aProduct());
  await store.dispatch('checkout/selectProduct', aProduct());
  await store.dispatch('checkout/updateDelivery', delivery);
  await store.dispatch('checkout/setQuantity', 2);
  store.commit('checkout/SET_STEP', 'summary');
  store.commit('checkout/SET_CARD_META', { brand: 'VISA', last4: '4242', installments: 3 });
  store.commit('payment/SET_CARD_TOKEN', 'tok_1');
  store.commit('payment/SET_IDEMPOTENCY_KEY', 'k1');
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
    version: 1,
    savedAt: savedAt.toISOString(),
    checkout: {
      productId: 'p1',
      slug: 'aurora',
      quantity: 2,
      step: 'summary',
      delivery,
      cardMeta: { brand: 'VISA', last4: '4242', installments: 3 },
    },
    payment: {
      cardToken: 'tok_1',
      idempotencyKey: 'k1',
      transactionId: null,
      reference: null,
      status: null,
    },
    ...patch,
  });
}
