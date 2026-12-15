import type { MutationTree } from 'vuex';
import { initialPaymentState, type PaymentState } from '@/store/modules/payment/state';

export const paymentMutations: MutationTree<PaymentState> = {
  SET_ACCEPTANCE(state, value: PaymentState['acceptance']) {
    state.acceptance = value;
  },
  SET_PROVIDER_NAME(state, value: string | null) {
    state.providerName = value;
  },
  SET_CARD_TOKEN(state, value: PaymentState['cardToken']) {
    state.cardToken = value;
  },
  SET_IDEMPOTENCY_KEY(state, value: string | null) {
    state.idempotencyKey = value;
  },
  ADOPT_TRANSACTION(state, id: string) {
    state.transactionId = id;
    state.reference = null;
    state.status = null;
  },
  SET_REFERENCE(state, value: string | null) {
    state.reference = value;
  },
  SET_STATUS(state, value: PaymentState['status']) {
    state.status = value;
  },
  SET_TRANSACTION(state, value: PaymentState['transaction']) {
    state.transaction = value;
  },
  SET_POLLING(state, value: PaymentState['polling']) {
    state.polling = value;
  },
  SET_BUSY(state, value: PaymentState['busy']) {
    state.busy = value;
  },
  SET_ERROR(state, value: string | null) {
    state.error = value;
  },
  SET_PAY_ATTEMPTED(state, value: boolean) {
    state.payAttempted = value;
  },
  SET_CONFIRMING(state, value: boolean) {
    state.confirming = value;
  },
  CLEAR_TRANSACTION(state) {
    state.transactionId = null;
    state.reference = null;
    state.status = null;
    state.transaction = null;
  },
  SETTLE(state) {
    state.cardToken = null;
    state.idempotencyKey = null;
    state.payAttempted = false;
  },
  RESET(state) {
    Object.assign(state, initialPaymentState());
  },
};
