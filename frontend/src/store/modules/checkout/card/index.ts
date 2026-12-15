import type { Module } from 'vuex';
import { createCardActions } from '@/store/modules/checkout/card/actions';
import { createCardGetters } from '@/store/modules/checkout/card/getters';
import { cardMutations } from '@/store/modules/checkout/card/mutations';
import { type CardState, initialCardState } from '@/store/modules/checkout/card/state';
import type { RootState } from '@/store/types/root-state';
import type { StoreDeps } from '@/store/types/store-deps';

export function createCardModule(deps: StoreDeps): Module<CardState, RootState> {
  return {
    namespaced: true,
    state: initialCardState,
    getters: createCardGetters(deps),
    mutations: cardMutations,
    actions: createCardActions(deps),
  };
}
