import type { GetterTree } from 'vuex';
import { isFinalStatus } from '@/domain/order/order-status';
import type { PaymentState } from '@/store/modules/payment/state';
import type { RootState } from '@/store/types/root-state';

export const paymentGetters: GetterTree<PaymentState, RootState> = {
  isFinal: (state) => isFinalStatus(state.status),
  canPay: (state, _getters, rootState, rootGetters) =>
    Boolean(
      state.cardToken &&
        state.idempotencyKey &&
        rootGetters['checkout/quoteFresh'] &&
        rootState.checkout.cardMeta &&
        rootState.checkout.acceptedTerms &&
        !rootGetters['cart/isEmpty'],
    ),
  canReplay: (state, _getters, rootState, rootGetters) =>
    Boolean(
      state.payAttempted &&
        state.cardToken &&
        state.idempotencyKey &&
        rootState.checkout.cardMeta &&
        !rootGetters['cart/isEmpty'],
    ),
};
