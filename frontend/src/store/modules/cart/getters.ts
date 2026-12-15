import { MAX_COPIES_PER_WORK } from '@/domain/cart/cart.constants';
import type { CartLine } from '@/domain/cart/cart-line';
import type { OrderItemInput } from '@/services/types/order-item';
import type { Product } from '@/services/types/product';
import type { CartItem, CartState } from '@/store/modules/cart/state';
import type { GetterHandlers } from '@/store/types/store-helpers';

export interface CartGetters {
  lines: CartLine[];
  totalCopies: number;
  subtotalInCents: number;
  isEmpty: boolean;
  orderItems: OrderItemInput[];
  capFor: (productId: string) => number;
}

function toLines(items: CartItem[], products: Product[]): CartLine[] {
  const lines: CartLine[] = [];
  for (const item of items) {
    const product = products.find((candidate) => candidate.id === item.productId);
    if (!product) continue;
    lines.push({
      product,
      quantity: item.quantity,
      subtotalInCents: product.priceInCents * item.quantity,
    });
  }
  return lines;
}

function capOf(products: Product[], productId: string): number {
  const product = products.find((candidate) => candidate.id === productId);
  return product ? Math.min(product.stock, MAX_COPIES_PER_WORK) : 0;
}

export const cartGetters: GetterHandlers<CartState, CartGetters> = {
  lines: (state, _getters, rootState) => toLines(state.items, rootState.catalog.products),
  totalCopies: (state) => state.items.reduce((sum, item) => sum + item.quantity, 0),
  subtotalInCents: (_state, getters) =>
    getters.lines.reduce((sum, line) => sum + line.subtotalInCents, 0),
  isEmpty: (state) => state.items.length === 0,
  orderItems: (state): OrderItemInput[] =>
    state.items.map((item) => ({ productId: item.productId, quantity: item.quantity })),
  capFor: (_state, _getters, rootState) => (productId) =>
    capOf(rootState.catalog.products, productId),
};
