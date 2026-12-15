import type { CardField, CardInput } from '@/domain/card/card.types';
import { type CardState, initialCardState } from '@/store/modules/checkout/card/state';
import type { MutationHandlers } from '@/store/types/store-helpers';

export interface CardMutations {
  PATCH: (patch: Partial<CardInput>) => void;
  TOUCH: (field: CardField) => void;
  SET_SUBMITTED: (value: boolean) => void;
  WIPE: () => void;
  RESET: () => void;
}

export const cardMutations: MutationHandlers<CardState, CardMutations> = {
  PATCH(state, patch) {
    Object.assign(state, patch);
  },
  TOUCH(state, field) {
    state.touched = { ...state.touched, [field]: true };
  },
  SET_SUBMITTED(state, value) {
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
