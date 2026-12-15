import { aProduct } from '@tests/support/factories/product.factory';
import { aStore } from '@tests/support/factories/store.factory';
import type { OrderItemInput } from '@/services/types/order-item';
import type { Product } from '@/services/types/product';
import type { StoreDeps } from '@/store/types/store-deps';

export const payDelivery = {
  fullName: 'Ana Pérez',
  email: 'ana@example.com',
  phone: '3001234567',
  cityCode: 'BOG',
  addressLine: 'Calle 1 # 2-3',
  addressDetail: '',
};

export const validCard = {
  number: '4242 4242 4242 4242',
  holder: 'Ana Pérez',
  expiry: '12/29',
  cvc: '123',
  installments: 3,
};

interface FlowOptions {
  deps?: Partial<StoreDeps>;
  products?: Product[];
  items?: OrderItemInput[];
}

export async function inCart(options: FlowOptions = {}) {
  const ctx = aStore(options.deps);
  const { store } = ctx;
  store.commit('catalog/SET_PRODUCTS', options.products ?? [aProduct()]);
  await store.dispatch('catalog/fetchDeliveryOptions');
  for (const item of options.items ?? [{ productId: 'p1', quantity: 2 }]) {
    await store.dispatch('cart/add', item);
  }
  return ctx;
}

export async function atCard(options: FlowOptions = {}) {
  const ctx = await inCart(options);
  await ctx.store.dispatch('checkout/updateDelivery', payDelivery);
  await ctx.store.dispatch('checkout/completeDelivery');
  return ctx;
}

export async function atReview(options: FlowOptions = {}) {
  const ctx = await atCard(options);
  await ctx.store.dispatch('checkout/card/update', validCard);
  await ctx.store.dispatch('checkout/setTerms', true);
  await ctx.store.dispatch('checkout/reviewOrder');
  return ctx;
}
