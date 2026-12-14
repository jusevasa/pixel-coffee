import type { InjectionKey } from 'vue';
import { createStore, type Store, useStore } from 'vuex';
import { createCatalogModule } from '@/store/modules/catalog';
import { createCheckoutModule } from '@/store/modules/checkout';
import { createPaymentModule } from '@/store/modules/payment';
import { createUiModule } from '@/store/modules/ui';
import { createPersistencePlugin } from '@/store/persistence/persistence.plugin';
import { readPersisted } from '@/store/persistence/read-persisted';
import { safeGetItem } from '@/store/persistence/safe-storage';
import type { RootState } from '@/store/types/root-state';
import type { StoreDeps } from '@/store/types/store-deps';

export type { RootState } from '@/store/types/root-state';
export type { StoreDeps } from '@/store/types/store-deps';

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
