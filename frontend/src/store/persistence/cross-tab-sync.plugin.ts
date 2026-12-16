import type { Plugin, Store } from 'vuex';
import { isLocale } from '@/i18n/initial-locale';
import { LOCALE_STORAGE_KEY } from '@/i18n/locale.constants';
import { CART_STORAGE_KEY, readPersistedCart } from '@/store/persistence/cart-persistence';
import type { RootState } from '@/store/types/root-state';

function hydrateCart(store: Store<RootState>, value: string | null, now: Date): void {
  if (store.state.payment.payAttempted) return;
  store.commit('HYDRATE_CART', readPersistedCart(value, now) ?? []);
}

export function createCrossTabSyncPlugin(
  storage: Storage | null,
  events: EventTarget | null,
  now: () => Date,
): Plugin<RootState> {
  return (store) => {
    if (!storage || !events) return;
    events.addEventListener('storage', (event) => {
      const { key, newValue } = event as StorageEvent;
      if (key === CART_STORAGE_KEY) hydrateCart(store, newValue, now());
      if (key === LOCALE_STORAGE_KEY && isLocale(newValue))
        store.commit('ui/HYDRATE_LOCALE', newValue);
    });
  };
}
