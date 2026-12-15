import type { CardField, CardInput } from '@/domain/card/card.types';
import type { CardGetters } from '@/store/modules/checkout/card/getters';
import type { CardMutations } from '@/store/modules/checkout/card/mutations';
import type { CardState } from '@/store/modules/checkout/card/state';
import type { StoreDeps } from '@/store/types/store-deps';
import type { ActionHandlers, ModuleContext } from '@/store/types/store-helpers';

export interface CardActions {
  update: (patch: Partial<CardInput>) => void;
  touch: (field: CardField) => void;
  submit: () => boolean;
  clear: () => void;
}

export type CardContext = ModuleContext<CardState, CardMutations, CardActions, CardGetters>;

export function createCardActions(_deps: StoreDeps): ActionHandlers<CardContext, CardActions> {
  return {
    update({ commit }, patch) {
      commit('PATCH', patch);
    },
    touch({ commit }, field) {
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
