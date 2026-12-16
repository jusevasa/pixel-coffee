import type { Locale } from '@/i18n/locale.constants';
import type { UiMutations } from '@/store/modules/ui/mutations';
import type { UiState } from '@/store/modules/ui/state';
import type { StoreDeps } from '@/store/types/store-deps';
import type { ActionHandlers, ModuleContext } from '@/store/types/store-helpers';

export interface UiActions {
  queueNotice: (text: string) => void;
  openCart: () => void;
  closeCart: () => void;
  takeNotice: () => string | null;
  changeLocale: (locale: Locale) => void;
}

export type UiContext = ModuleContext<UiState, UiMutations, UiActions, Record<never, never>>;

export function createUiActions(_deps: StoreDeps): ActionHandlers<UiContext, UiActions> {
  return {
    queueNotice({ commit }, text) {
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
    changeLocale({ commit }, locale) {
      commit('SET_LOCALE', locale);
    },
  };
}
