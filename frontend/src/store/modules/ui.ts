import type { Module } from 'vuex';
import type { DetailsTab, RootState, StoreDeps, UiState } from '@/store/types';

export function createUiModule(_deps: StoreDeps): Module<UiState, RootState> {
  return {
    namespaced: true,
    state: (): UiState => ({
      detailsOpen: false,
      detailsTab: 'card',
      shippingOpen: false,
      pendingNotice: null,
    }),
    mutations: {
      SET_DETAILS(state, payload: { open: boolean; tab?: DetailsTab }) {
        state.detailsOpen = payload.open;
        if (payload.tab) state.detailsTab = payload.tab;
      },
      SET_TAB(state, tab: DetailsTab) {
        state.detailsTab = tab;
      },
      SET_SHIPPING(state, open: boolean) {
        state.shippingOpen = open;
      },
      SET_NOTICE(state, text: string | null) {
        state.pendingNotice = text;
      },
    },
    actions: {
      openDetails({ commit }, tab: DetailsTab = 'card') {
        commit('SET_DETAILS', { open: true, tab });
      },
      closeDetails({ commit }) {
        commit('SET_DETAILS', { open: false });
      },
      setDetailsTab({ commit }, tab: DetailsTab) {
        commit('SET_TAB', tab);
      },
      toggleShipping({ commit }, open: boolean) {
        commit('SET_SHIPPING', open);
      },
      queueNotice({ commit }, text: string) {
        commit('SET_NOTICE', text);
      },
      takeNotice({ state, commit }) {
        const notice = state.pendingNotice;
        commit('SET_NOTICE', null);
        return notice;
      },
    },
  };
}
