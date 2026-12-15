import type { ActionTree } from 'vuex';
import { toProductFilters } from '@/domain/search/home-query';
import type { HomeQuery } from '@/domain/search/home-query.types';
import { RequestAbortedError } from '@/services/api/request-aborted.error';
import { describeFailure } from '@/services/errors/describe-failure';
import type { SearchState } from '@/store/modules/search/state';
import type { RootState } from '@/store/types/root-state';
import type { StoreDeps } from '@/store/types/store-deps';

export function createSearchActions(deps: StoreDeps): ActionTree<SearchState, RootState> {
  return {
    async run({ commit }, payload: { query: HomeQuery; signal?: AbortSignal }) {
      commit('START', payload.query);
      try {
        const results = await deps.api.searchProducts(toProductFilters(payload.query), {
          signal: payload.signal,
        });
        commit('SUCCEED', results);
      } catch (error) {
        if (error instanceof RequestAbortedError) return;
        commit('FAIL', describeFailure('searchCatalog', error));
      }
    },
    reset({ commit }) {
      commit('RESET');
    },
  };
}
