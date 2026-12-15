import type { ActionTree } from 'vuex';
import type { CardField, CardInput } from '@/domain/card/card.types';
import type { CardState } from '@/store/modules/checkout/card/state';
import type { RootState } from '@/store/types/root-state';
import type { StoreDeps } from '@/store/types/store-deps';

export function createCardActions(_deps: StoreDeps): ActionTree<CardState, RootState> {
  return {
    update({ commit }, patch: Partial<CardInput>) {
      commit('PATCH', patch);
    },
    touch({ commit }, field: CardField) {
      commit('TOUCH', field);
    },
    submit({ commit, getters }) {
      commit('SET_SUBMITTED', true);
      return getters.valid;
    },
    clear({ commit }) {
      commit('WIPE');
    },
  };
}
