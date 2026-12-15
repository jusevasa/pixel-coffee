import type { Module } from 'vuex';
import { createCatalogActions } from '@/store/modules/catalog/actions';
import { catalogGetters } from '@/store/modules/catalog/getters';
import { catalogMutations } from '@/store/modules/catalog/mutations';
import { type CatalogState, initialCatalogState } from '@/store/modules/catalog/state';
import type { RootState } from '@/store/types/root-state';
import type { StoreDeps } from '@/store/types/store-deps';

export function createCatalogModule(deps: StoreDeps): Module<CatalogState, RootState> {
  return {
    namespaced: true,
    state: initialCatalogState,
    getters: catalogGetters,
    mutations: catalogMutations,
    actions: createCatalogActions(deps),
  };
}
