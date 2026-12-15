import type { ActionTree } from 'vuex';
import { MAX_WORKS_PER_ORDER } from '@/domain/cart/cart.constants';
import { adjustToStock, applyShortages, type CartAdjustment } from '@/domain/cart/cart-adjustment';
import { describeChanges } from '@/domain/cart/cart-copy';
import type { OrderItemInput } from '@/services/types/order-item';
import type { StockShortage } from '@/services/types/stock-shortage';
import type { AddResult } from '@/store/modules/cart/add-result';
import type { CartItem, CartState } from '@/store/modules/cart/state';
import type { RootState } from '@/store/types/root-state';
import type { StoreDeps } from '@/store/types/store-deps';

interface CartContext {
  state: CartState;
  rootState: RootState;
  commit: (type: string, payload?: CartItem[]) => void;
}

function isValidQuantity(quantity: number): boolean {
  return Number.isInteger(quantity) && quantity >= 1;
}

function withQuantity(items: CartItem[], productId: string, quantity: number): CartItem[] {
  const exists = items.some((item) => item.productId === productId);
  if (!exists) return [...items, { productId, quantity }];
  return items.map((item) => (item.productId === productId ? { productId, quantity } : item));
}

function frozen(rootState: RootState): boolean {
  return rootState.payment.payAttempted;
}

function commitAdjustment(context: CartContext, adjusted: CartAdjustment): string | null {
  const dropped = adjusted.items.length !== context.state.items.length;
  if (adjusted.changes.length === 0 && !dropped) return null;
  context.commit('SET_ITEMS', adjusted.items);
  return describeChanges(adjusted.changes);
}

export function createCartActions(_deps: StoreDeps): ActionTree<CartState, RootState> {
  return {
    add({ state, getters, commit, rootState }, payload: OrderItemInput): AddResult {
      if (frozen(rootState) || !isValidQuantity(payload.quantity)) return 'capped';
      const current = state.items.find((item) => item.productId === payload.productId);
      if (!current && state.items.length >= MAX_WORKS_PER_ORDER) return 'full';
      const cap: number = getters.capFor(payload.productId);
      const wanted = (current?.quantity ?? 0) + payload.quantity;
      const target = Math.min(wanted, cap);
      if (target > (current?.quantity ?? 0)) {
        commit('SET_ITEMS', withQuantity(state.items, payload.productId, target));
      }
      return wanted > cap ? 'capped' : 'added';
    },
    setQuantity({ state, getters, commit, rootState }, payload: OrderItemInput) {
      if (frozen(rootState) || !isValidQuantity(payload.quantity)) return;
      const exists = state.items.some((item) => item.productId === payload.productId);
      const cap: number = getters.capFor(payload.productId);
      if (!exists || cap < 1) return;
      const quantity = Math.min(cap, Math.max(1, payload.quantity));
      commit('SET_ITEMS', withQuantity(state.items, payload.productId, quantity));
    },
    remove({ state, commit, rootState }, productId: string) {
      if (frozen(rootState)) return;
      commit(
        'SET_ITEMS',
        state.items.filter((item) => item.productId !== productId),
      );
    },
    clear({ commit }) {
      commit('CLEAR');
    },
    reconcile(context): string | null {
      const { rootState } = context;
      if (frozen(rootState) || !rootState.catalog.listed) return null;
      const adjusted = adjustToStock(context.state.items, rootState.catalog.products);
      return commitAdjustment(context, adjusted);
    },
    applyShortages(context, shortages: readonly StockShortage[]): string | null {
      const { rootState, state } = context;
      if (frozen(rootState)) return null;
      const adjusted = applyShortages(state.items, shortages, rootState.catalog.products);
      return commitAdjustment(context, adjusted);
    },
  };
}
