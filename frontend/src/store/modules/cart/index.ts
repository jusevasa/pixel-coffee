import type { Module } from 'vuex';
import { createCartActions } from '@/store/modules/cart/actions';
import { cartGetters } from '@/store/modules/cart/getters';
import { createCartMutations } from '@/store/modules/cart/mutations';
import { type CartState, initialCartState } from '@/store/modules/cart/state';
import type { RootState } from '@/store/types/root-state';
import type { StoreDeps } from '@/store/types/store-deps';

export type { AddResult } from '@/store/modules/cart/add-result';

export function createCartModule(deps: StoreDeps): Module<CartState, RootState> {
  return {
    namespaced: true,
    state: initialCartState,
    getters: cartGetters,
    mutations: createCartMutations(deps),
    actions: createCartActions(deps),
  };
}
