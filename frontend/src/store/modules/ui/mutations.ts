import type { Locale } from '@/i18n/locale.constants';
import type { UiState } from '@/store/modules/ui/state';
import type { MutationHandlers } from '@/store/types/store-helpers';

export interface UiMutations {
  SET_NOTICE: (text: string | null) => void;
  SET_CART_OPEN: (value: boolean) => void;
  SET_LOCALE: (locale: Locale) => void;
  HYDRATE_LOCALE: (locale: Locale) => void;
}

export const uiMutations: MutationHandlers<UiState, UiMutations> = {
  SET_NOTICE(state, text) {
    state.pendingNotice = text;
  },
  SET_CART_OPEN(state, value) {
    state.cartOpen = value;
  },
  SET_LOCALE(state, locale) {
    state.locale = locale;
  },
  HYDRATE_LOCALE(state, locale) {
    state.locale = locale;
  },
};
