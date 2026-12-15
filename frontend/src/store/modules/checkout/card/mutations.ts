import type { MutationTree } from 'vuex';
import type { CardField, CardInput } from '@/domain/card/card.types';
import { type CardState, initialCardState } from '@/store/modules/checkout/card/state';

export const cardMutations: MutationTree<CardState> = {
  PATCH(state, patch: Partial<CardInput>) {
    Object.assign(state, patch);
  },
  TOUCH(state, field: CardField) {
    state.touched = { ...state.touched, [field]: true };
  },
  SET_SUBMITTED(state, value: boolean) {
    state.submitted = value;
  },
  WIPE(state) {
    state.number = '';
    state.expiry = '';
    state.cvc = '';
    state.touched = {};
    state.submitted = false;
  },
  RESET(state) {
    Object.assign(state, initialCardState());
  },
};
