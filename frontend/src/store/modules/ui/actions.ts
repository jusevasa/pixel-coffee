import type { ActionTree } from 'vuex';
import type { UiState } from '@/store/modules/ui/state';
import type { RootState } from '@/store/types/root-state';
import type { StoreDeps } from '@/store/types/store-deps';

export function createUiActions(_deps: StoreDeps): ActionTree<UiState, RootState> {
  return {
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
  };
}
