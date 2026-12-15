import type { MutationTree } from 'vuex';
import type { CartItem, CartState } from '@/store/modules/cart/state';
import type { StoreDeps } from '@/store/types/store-deps';

export function createCartMutations(deps: StoreDeps): MutationTree<CartState> {
  return {
    SET_ITEMS(state, items: CartItem[]) {
      state.items = items;
      state.changedAt = deps.now().toISOString();
    },
    CLEAR(state) {
      state.items = [];
      state.changedAt = null;
    },
  };
}
