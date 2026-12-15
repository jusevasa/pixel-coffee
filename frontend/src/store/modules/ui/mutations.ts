import type { UiState } from '@/store/modules/ui/state';
import type { MutationHandlers } from '@/store/types/store-helpers';

export interface UiMutations {
  SET_NOTICE: (text: string | null) => void;
  SET_CART_OPEN: (value: boolean) => void;
}

export const uiMutations: MutationHandlers<UiState, UiMutations> = {
  SET_NOTICE(state, text) {
    state.pendingNotice = text;
  },
  SET_CART_OPEN(state, value) {
    state.cartOpen = value;
  },
};
