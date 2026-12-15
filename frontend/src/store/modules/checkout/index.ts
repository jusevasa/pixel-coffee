import type { Module } from 'vuex';
import { createCheckoutActions } from '@/store/modules/checkout/actions';
import { createCardModule } from '@/store/modules/checkout/card';
import { checkoutGetters } from '@/store/modules/checkout/getters';
import { checkoutMutations } from '@/store/modules/checkout/mutations';
import { type CheckoutState, initialCheckoutState } from '@/store/modules/checkout/state';
import type { RootState } from '@/store/types/root-state';
import type { StoreDeps } from '@/store/types/store-deps';

export function createCheckoutModule(deps: StoreDeps): Module<CheckoutState, RootState> {
  return {
    namespaced: true,
    state: initialCheckoutState,
    modules: { card: createCardModule(deps) },
    getters: checkoutGetters,
    mutations: checkoutMutations,
    actions: createCheckoutActions(deps),
  };
}
