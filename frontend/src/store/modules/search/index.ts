import type { Module } from 'vuex';
import { createSearchActions } from '@/store/modules/search/actions';
import { searchMutations } from '@/store/modules/search/mutations';
import { initialSearchState, type SearchState } from '@/store/modules/search/state';
import type { RootState } from '@/store/types/root-state';
import type { StoreDeps } from '@/store/types/store-deps';

export function createSearchModule(deps: StoreDeps): Module<SearchState, RootState> {
  return {
    namespaced: true,
    state: initialSearchState,
    mutations: searchMutations,
    actions: createSearchActions(deps),
  };
}
