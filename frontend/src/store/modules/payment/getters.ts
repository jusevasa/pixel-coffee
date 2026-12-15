import { isFinalStatus } from '@/domain/order/order-status';
import type { PaymentState } from '@/store/modules/payment/state';
import type { GetterHandlers } from '@/store/types/store-helpers';

export interface PaymentGetters {
  isFinal: boolean;
  canPay: boolean;
  canReplay: boolean;
}

export const paymentGetters: GetterHandlers<PaymentState, PaymentGetters> = {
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
