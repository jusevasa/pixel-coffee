import type { CartItem, CartState } from '@/store/modules/cart/state';
import type { StoreDeps } from '@/store/types/store-deps';
import type { MutationHandlers } from '@/store/types/store-helpers';

export interface CartMutations {
  SET_ITEMS: (items: CartItem[]) => void;
  CLEAR: () => void;
}

export function createCartMutations(deps: StoreDeps): MutationHandlers<CartState, CartMutations> {
  return {
    SET_ITEMS(state, items) {
      state.items = items;
      state.changedAt = deps.now().toISOString();
    },
    CLEAR(state) {
      state.items = [];
      state.changedAt = null;
    },
  };
}
