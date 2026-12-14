import type { InjectionKey } from 'vue';
import { createStore, type Store, useStore } from 'vuex';
import { createCatalogModule } from './modules/catalog';
import { createCheckoutModule } from './modules/checkout';
import { createPaymentModule } from './modules/payment';
import { createUiModule } from './modules/ui';
import { createPersistencePlugin, readPersisted, safeGetItem } from './persistence';
import type { RootState, StoreDeps } from './types';

export type { RootState, StoreDeps } from './types';

export const storeKey: InjectionKey<Store<RootState>> = Symbol('app-store');

export function createAppStore(deps: StoreDeps): Store<RootState> {
  const store = createStore<RootState>({
    modules: {
      catalog: createCatalogModule(deps),
      ui: createUiModule(deps),
      checkout: createCheckoutModule(deps),
      payment: createPaymentModule(deps),
    },
    plugins: [createPersistencePlugin(deps.storage, deps.now)],
  });
  const restored = readPersisted(safeGetItem(deps.storage), deps.now());
  if (restored) {
    store.replaceState({
      ...store.state,
      checkout: { ...store.state.checkout, ...restored.checkout },
      payment: { ...store.state.payment, ...restored.payment },
    });
  }
  return store;
}

export function useAppStore(): Store<RootState> {
  return useStore(storeKey);
}
