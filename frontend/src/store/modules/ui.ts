import type { Module } from 'vuex';
import type { RootState } from '@/store/types/root-state';
import type { StoreDeps } from '@/store/types/store-deps';
import type { UiState } from '@/store/types/ui-state';

export function createUiModule(_deps: StoreDeps): Module<UiState, RootState> {
  return {
    namespaced: true,
    state: (): UiState => ({
      pendingNotice: null,
    }),
    mutations: {
      SET_NOTICE(state, text: string | null) {
        state.pendingNotice = text;
      },
    },
    actions: {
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
