import { MAX_WORKS_PER_ORDER } from '@/domain/cart/cart.constants';
import { adjustToStock, applyShortages, type CartAdjustment } from '@/domain/cart/cart-adjustment';
import { describeChanges } from '@/domain/cart/cart-copy';
import type { OrderItemInput } from '@/services/types/order-item';
import type { StockShortage } from '@/services/types/stock-shortage';
import type { AddResult } from '@/store/modules/cart/add-result';
import type { CartGetters } from '@/store/modules/cart/getters';
import type { CartMutations } from '@/store/modules/cart/mutations';
import type { CartItem, CartState } from '@/store/modules/cart/state';
import type { RootState } from '@/store/types/root-state';
import type { StoreDeps } from '@/store/types/store-deps';
import type { ActionHandlers, ModuleContext } from '@/store/types/store-helpers';

export interface CartActions {
  add: (payload: OrderItemInput) => AddResult;
  setQuantity: (payload: OrderItemInput) => void;
  remove: (productId: string) => void;
  clear: () => void;
  empty: () => CartItem[];
  restore: (items: readonly CartItem[]) => void;
  reconcile: () => string | null;
  applyShortages: (shortages: readonly StockShortage[]) => string | null;
}

export type CartContext = ModuleContext<CartState, CartMutations, CartActions, CartGetters>;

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

export function createCartActions(_deps: StoreDeps): ActionHandlers<CartContext, CartActions> {
  return {
    add({ state, getters, commit, rootState }, payload) {
      if (frozen(rootState) || !isValidQuantity(payload.quantity)) return 'capped';
      const current = state.items.find((item) => item.productId === payload.productId);
      if (!current && state.items.length >= MAX_WORKS_PER_ORDER) return 'full';
      const cap = getters.capFor(payload.productId);
      const wanted = (current?.quantity ?? 0) + payload.quantity;
      const target = Math.min(wanted, cap);
      if (target > (current?.quantity ?? 0)) {
        commit('SET_ITEMS', withQuantity(state.items, payload.productId, target));
      }
      return wanted > cap ? 'capped' : 'added';
    },
    setQuantity({ state, getters, commit, rootState }, payload) {
      if (frozen(rootState) || !isValidQuantity(payload.quantity)) return;
      const exists = state.items.some((item) => item.productId === payload.productId);
      const cap = getters.capFor(payload.productId);
      if (!exists || cap < 1) return;
      const quantity = Math.min(cap, Math.max(1, payload.quantity));
      commit('SET_ITEMS', withQuantity(state.items, payload.productId, quantity));
    },
    remove({ state, commit, rootState }, productId) {
      if (frozen(rootState)) return;
      commit(
        'SET_ITEMS',
        state.items.filter((item) => item.productId !== productId),
      );
    },
    clear({ commit }) {
      commit('CLEAR');
    },
    empty({ state, commit, rootState }) {
      if (frozen(rootState)) return [];
      const removed = state.items;
      commit('SET_ITEMS', []);
      return removed;
    },
    restore({ state, getters, commit, rootState }, items) {
      if (frozen(rootState) || state.items.length > 0) return;
      const restored = items
        .map((item) => ({
          ...item,
          quantity: Math.min(item.quantity, getters.capFor(item.productId)),
        }))
        .filter((item) => item.quantity >= 1);
      commit('SET_ITEMS', restored);
    },
    reconcile(context) {
      const { rootState } = context;
      if (frozen(rootState) || !rootState.catalog.listed) return null;
      const adjusted = adjustToStock(context.state.items, rootState.catalog.products);
      return commitAdjustment(context, adjusted);
    },
    applyShortages(context, shortages) {
      const { rootState, state } = context;
      if (frozen(rootState)) return null;
      const adjusted = applyShortages(state.items, shortages, rootState.catalog.products);
      return commitAdjustment(context, adjusted);
    },
  };
}
