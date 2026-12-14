import type { InjectionKey } from 'vue';
import { createStore, type Store, useStore } from 'vuex';
import { createCatalogModule } from './modules/catalog';
import { createCheckoutModule } from './modules/checkout';
import { createPaymentModule } from './modules/payment';
import { createUiModule } from './modules/ui';
import type { RootState, StoreDeps } from './types';

export type { RootState, StoreDeps } from './types';

export const storeKey: InjectionKey<Store<RootState>> = Symbol('app-store');

export function createAppStore(deps: StoreDeps): Store<RootState> {
  return createStore<RootState>({
    modules: {
      catalog: createCatalogModule(deps),
      ui: createUiModule(deps),
      checkout: createCheckoutModule(deps),
      payment: createPaymentModule(deps),
    },
  });
}

export function useAppStore(): Store<RootState> {
  return useStore(storeKey);
}
