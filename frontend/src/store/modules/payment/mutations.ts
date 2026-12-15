import { initialPaymentState, type PaymentState } from '@/store/modules/payment/state';
import type { MutationHandlers } from '@/store/types/store-helpers';

export interface PaymentMutations {
  SET_ACCEPTANCE: (value: PaymentState['acceptance']) => void;
  SET_PROVIDER_NAME: (value: string | null) => void;
  SET_CARD_TOKEN: (value: PaymentState['cardToken']) => void;
  SET_IDEMPOTENCY_KEY: (value: string | null) => void;
  ADOPT_TRANSACTION: (id: string) => void;
  SET_REFERENCE: (value: string | null) => void;
  SET_STATUS: (value: PaymentState['status']) => void;
  SET_TRANSACTION: (value: PaymentState['transaction']) => void;
  SET_POLLING: (value: PaymentState['polling']) => void;
  SET_BUSY: (value: PaymentState['busy']) => void;
  SET_ERROR: (value: string | null) => void;
  SET_PAY_ATTEMPTED: (value: boolean) => void;
  SET_CONFIRMING: (value: boolean) => void;
  CLEAR_TRANSACTION: () => void;
  SETTLE: () => void;
  RESET: () => void;
}

export const paymentMutations: MutationHandlers<PaymentState, PaymentMutations> = {
  SET_ACCEPTANCE(state, value) {
    state.acceptance = value;
  },
  SET_PROVIDER_NAME(state, value) {
    state.providerName = value;
  },
  SET_CARD_TOKEN(state, value) {
    state.cardToken = value;
  },
  SET_IDEMPOTENCY_KEY(state, value) {
    state.idempotencyKey = value;
  },
  ADOPT_TRANSACTION(state, id) {
    state.transactionId = id;
    state.reference = null;
    state.status = null;
  },
  SET_REFERENCE(state, value) {
    state.reference = value;
  },
  SET_STATUS(state, value) {
    state.status = value;
  },
  SET_TRANSACTION(state, value) {
    state.transaction = value;
  },
  SET_POLLING(state, value) {
    state.polling = value;
  },
  SET_BUSY(state, value) {
    state.busy = value;
  },
  SET_ERROR(state, value) {
    state.error = value;
  },
  SET_PAY_ATTEMPTED(state, value) {
    state.payAttempted = value;
  },
  SET_CONFIRMING(state, value) {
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
