import type { MutationTree } from 'vuex';
import type { CartItem } from '@/store/types/cart-state';
import type { PaymentGuard } from '@/store/types/payment-guard';
import type { RootState } from '@/store/types/root-state';

export const CROSS_TAB_MUTATIONS: MutationTree<RootState> = {
  HYDRATE_CART(state, items: CartItem[]) {
    state.cart.items = items;
  },
  ADOPT_PAYMENT_GUARD(state, guard: PaymentGuard) {
    if (state.payment.transactionId !== guard.transactionId) state.payment.reference = null;
    Object.assign(state.payment, guard);
  },
};
