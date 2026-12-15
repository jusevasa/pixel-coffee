import type { CartItem } from '@/store/modules/cart/state';
import type { RootState } from '@/store/types/root-state';
import type { MutationHandlers } from '@/store/types/store-helpers';

export interface RootMutations {
  HYDRATE_CART: (items: CartItem[]) => void;
}

export const CROSS_TAB_MUTATIONS: MutationHandlers<RootState, RootMutations> = {
  HYDRATE_CART(state, items) {
    state.cart.items = items;
  },
};
