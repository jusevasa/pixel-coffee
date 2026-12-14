import type { Module } from 'vuex';
import type { PaymentState, RootState, StoreDeps } from '../types';

function initialPaymentState(): PaymentState {
  return {
    acceptance: null,
    cardToken: null,
    idempotencyKey: null,
    transactionId: null,
    reference: null,
    status: null,
    transaction: null,
    polling: 'idle',
    busy: null,
    error: null,
  };
}

export function createPaymentModule(deps: StoreDeps): Module<PaymentState, RootState> {
  return {
    namespaced: true,
    state: initialPaymentState,
    mutations: {
      SET_ACCEPTANCE(state, value: PaymentState['acceptance']) {
        state.acceptance = value;
      },
      SET_CARD_TOKEN(state, value: PaymentState['cardToken']) {
        state.cardToken = value;
      },
      SET_IDEMPOTENCY_KEY(state, value: string | null) {
        state.idempotencyKey = value;
      },
      SET_TRANSACTION_ID(state, value: string | null) {
        state.transactionId = value;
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
      RESET(state) {
        Object.assign(state, initialPaymentState());
      },
    },
    actions: {
      ensureIdempotencyKey({ state, commit }) {
        if (!state.idempotencyKey) commit('SET_IDEMPOTENCY_KEY', deps.newId());
      },
    },
  };
}
