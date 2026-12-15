import type { MutationTree } from 'vuex';
import type { UiState } from '@/store/modules/ui/state';

export const uiMutations: MutationTree<UiState> = {
  SET_NOTICE(state, text: string | null) {
    state.pendingNotice = text;
  },
  SET_CART_OPEN(state, value: boolean) {
    state.cartOpen = value;
  },
};
