import type { Plugin } from 'vuex';
import { setI18nLocale } from '@/i18n';
import { LOCALE_STORAGE_KEY } from '@/i18n/locale.constants';
import { safeSetItem } from '@/store/persistence/safe-storage';
import type { RootState } from '@/store/types/root-state';

const LOCALE_MUTATIONS = new Set(['ui/SET_LOCALE', 'ui/HYDRATE_LOCALE']);
const CHOSEN_BY_USER = 'ui/SET_LOCALE';

export function createLocalePlugin(storage: Storage | null): Plugin<RootState> {
  return (store) => {
    store.subscribe((mutation, state) => {
      if (!LOCALE_MUTATIONS.has(mutation.type)) return;
      setI18nLocale(state.ui.locale);
      if (typeof document !== 'undefined') document.documentElement.lang = state.ui.locale;
      if (storage && mutation.type === CHOSEN_BY_USER) {
        safeSetItem(storage, state.ui.locale, LOCALE_STORAGE_KEY);
      }
    });
  };
}
