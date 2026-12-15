import type { MutationTree } from 'vuex';
import type { HomeQuery } from '@/domain/search/home-query.types';
import type { Product } from '@/services/types/product';
import { initialSearchState, type SearchState } from '@/store/modules/search/state';

export const searchMutations: MutationTree<SearchState> = {
  START(state, query: HomeQuery) {
    state.query = query;
    state.status = 'loading';
    state.error = null;
  },
  SUCCEED(state, results: Product[]) {
    state.results = results;
    state.status = 'ready';
  },
  FAIL(state, error: string) {
    state.status = 'error';
    state.error = error;
  },
  RESET(state) {
    Object.assign(state, initialSearchState());
  },
};
