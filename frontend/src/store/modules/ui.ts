import type { Module } from 'vuex';
import type { RootState } from '@/store/types/root-state';
import type { StoreDeps } from '@/store/types/store-deps';
import type { UiState } from '@/store/types/ui-state';

export function createUiModule(_deps: StoreDeps): Module<UiState, RootState> {
  return {
    namespaced: true,
    state: (): UiState => ({
      pendingNotice: null,
      cartOpen: false,
    }),
    mutations: {
      SET_NOTICE(state, text: string | null) {
        state.pendingNotice = text;
      },
      SET_CART_OPEN(state, value: boolean) {
        state.cartOpen = value;
      },
    },
    actions: {
      queueNotice({ commit }, text: string) {
        commit('SET_NOTICE', text);
      },
      openCart({ commit }) {
        commit('SET_CART_OPEN', true);
      },
      closeCart({ commit }) {
        commit('SET_CART_OPEN', false);
      },
      takeNotice({ state, commit }) {
        const notice = state.pendingNotice;
        commit('SET_NOTICE', null);
        return notice;
      },
    },
  };
}
