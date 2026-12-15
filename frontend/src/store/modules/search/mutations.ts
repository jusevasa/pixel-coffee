import type { HomeQuery } from '@/domain/search/home-query.types';
import type { Product } from '@/services/types/product';
import { initialSearchState, type SearchState } from '@/store/modules/search/state';
import type { MutationHandlers } from '@/store/types/store-helpers';

export interface SearchMutations {
  START: (query: HomeQuery) => void;
  SUCCEED: (results: Product[]) => void;
  FAIL: (error: string) => void;
  RESET: () => void;
}

export const searchMutations: MutationHandlers<SearchState, SearchMutations> = {
  START(state, query) {
    state.query = query;
    state.status = 'loading';
    state.error = null;
  },
  SUCCEED(state, results) {
    state.results = results;
    state.status = 'ready';
  },
  FAIL(state, error) {
    state.status = 'error';
    state.error = error;
  },
  RESET(state) {
    Object.assign(state, initialSearchState());
  },
};
