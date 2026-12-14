import type { Module } from 'vuex';
import type { RootState } from '@/store/types/root-state';
import type { StoreDeps } from '@/store/types/store-deps';
import type { DetailsTab, UiState } from '@/store/types/ui-state';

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
      openShipping({ commit }) {
        commit('SET_SHIPPING', true);
      },
      closeShipping({ commit }) {
        commit('SET_SHIPPING', false);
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
