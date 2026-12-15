import type { Module } from 'vuex';
import { createPaymentActions } from '@/store/modules/payment/actions';
import { paymentGetters } from '@/store/modules/payment/getters';
import { paymentMutations } from '@/store/modules/payment/mutations';
import { initialPaymentState, type PaymentState } from '@/store/modules/payment/state';
import type { RootState } from '@/store/types/root-state';
import type { StoreDeps } from '@/store/types/store-deps';

export function createPaymentModule(deps: StoreDeps): Module<PaymentState, RootState> {
  return {
    namespaced: true,
    state: initialPaymentState,
    getters: paymentGetters,
    mutations: paymentMutations,
    actions: createPaymentActions(deps),
  };
}
