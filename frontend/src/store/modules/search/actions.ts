import { toProductFilters } from '@/domain/search/home-query';
import type { HomeQuery } from '@/domain/search/home-query.types';
import { RequestAbortedError } from '@/services/api/request-aborted.error';
import { describeFailure } from '@/services/errors/describe-failure';
import type { SearchMutations } from '@/store/modules/search/mutations';
import type { SearchState } from '@/store/modules/search/state';
import type { StoreDeps } from '@/store/types/store-deps';
import type { ActionHandlers, ModuleContext } from '@/store/types/store-helpers';

export interface SearchRunPayload {
  query: HomeQuery;
  signal?: AbortSignal;
}

export interface SearchActions {
  run: (payload: SearchRunPayload) => Promise<void>;
  reset: () => void;
}

export type SearchContext = ModuleContext<
  SearchState,
  SearchMutations,
  SearchActions,
  Record<never, never>
>;

export function createSearchActions(deps: StoreDeps): ActionHandlers<SearchContext, SearchActions> {
  return {
    async run({ commit }, payload) {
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
