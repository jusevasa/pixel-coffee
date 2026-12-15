import type { InjectionKey } from 'vue';
import { createStore, useStore } from 'vuex';
import { createCartModule } from '@/store/modules/cart';
import { createCatalogModule } from '@/store/modules/catalog';
import { createCheckoutModule } from '@/store/modules/checkout';
import { createPaymentModule } from '@/store/modules/payment';
import { createSearchModule } from '@/store/modules/search';
import { createUiModule } from '@/store/modules/ui';
import { CART_STORAGE_KEY, readPersistedCart } from '@/store/persistence/cart-persistence';
import { createCartPersistencePlugin } from '@/store/persistence/cart-persistence.plugin';
import { CROSS_TAB_MUTATIONS } from '@/store/persistence/cross-tab.mutations';
import { createCrossTabSyncPlugin } from '@/store/persistence/cross-tab-sync.plugin';
import { createPersistencePlugin } from '@/store/persistence/persistence.plugin';
import { readPersisted } from '@/store/persistence/read-persisted';
import { safeGetItem } from '@/store/persistence/safe-storage';
import type { AppStore } from '@/store/types/app-store';
import type { RootState } from '@/store/types/root-state';
import type { StoreDeps } from '@/store/types/store-deps';

export type { AppStore } from '@/store/types/app-store';
export type { RootState } from '@/store/types/root-state';
export type { StoreDeps } from '@/store/types/store-deps';

export const storeKey: InjectionKey<AppStore> = Symbol('app-store');

export function createAppStore(deps: StoreDeps): AppStore {
  const store = createStore<RootState>({
    modules: {
      catalog: createCatalogModule(deps),
      ui: createUiModule(deps),
      checkout: createCheckoutModule(deps),
      payment: createPaymentModule(deps),
      cart: createCartModule(deps),
      search: createSearchModule(deps),
    },
    mutations: CROSS_TAB_MUTATIONS,
    plugins: [
      createPersistencePlugin(deps.storage, deps.now),
      createCartPersistencePlugin(deps.storage),
      createCrossTabSyncPlugin(deps.storage, deps.storageEvents ?? null, deps.now),
    ],
  });
  const restored = readPersisted(safeGetItem(deps.storage), deps.now());
  if (restored) {
    store.replaceState({
      ...store.state,
      checkout: { ...store.state.checkout, ...restored.checkout },
      payment: { ...store.state.payment, ...restored.payment },
    });
  }
  const cartItems = readPersistedCart(safeGetItem(deps.storage, CART_STORAGE_KEY), deps.now());
  if (cartItems) {
    store.replaceState({ ...store.state, cart: { ...store.state.cart, items: cartItems } });
  }
  return store;
}

export function useAppStore(): AppStore {
  return useStore(storeKey);
}
