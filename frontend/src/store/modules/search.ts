import type { Module } from 'vuex';
import { toProductFilters } from '@/domain/search/home-query';
import type { HomeQuery } from '@/domain/search/home-query.types';
import { RequestAbortedError } from '@/services/api/request-aborted.error';
import { describeFailure } from '@/services/errors/describe-failure';
import type { Product } from '@/services/types/product';
import type { RootState } from '@/store/types/root-state';
import type { SearchState } from '@/store/types/search-state';
import type { StoreDeps } from '@/store/types/store-deps';

function initialState(): SearchState {
  return { query: null, results: null, status: 'idle', error: null };
}

export function createSearchModule(deps: StoreDeps): Module<SearchState, RootState> {
  return {
    namespaced: true,
    state: initialState,
    mutations: {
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
        Object.assign(state, initialState());
      },
    },
    actions: {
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
    },
  };
}
