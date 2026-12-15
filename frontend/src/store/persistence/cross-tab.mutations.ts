import type { MutationTree } from 'vuex';
import type { CartItem } from '@/store/modules/cart/state';
import type { RootState } from '@/store/types/root-state';

export const CROSS_TAB_MUTATIONS: MutationTree<RootState> = {
  HYDRATE_CART(state, items: CartItem[]) {
    state.cart.items = items;
  },
};
