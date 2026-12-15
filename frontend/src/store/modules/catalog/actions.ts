import type { ActionTree } from 'vuex';
import { ApiError } from '@/services/api/api.error';
import { RequestAbortedError } from '@/services/api/request-aborted.error';
import type { RequestOptions } from '@/services/api/request-options.types';
import { describeFailure } from '@/services/errors/describe-failure';
import type { CatalogState } from '@/store/modules/catalog/state';
import type { RootState } from '@/store/types/root-state';
import type { StoreDeps } from '@/store/types/store-deps';

export function createCatalogActions(deps: StoreDeps): ActionTree<CatalogState, RootState> {
  return {
    async fetchProducts({ commit }, options?: RequestOptions) {
      commit('SET_STATUS', { status: 'loading' });
      try {
        commit('SET_PRODUCTS', await deps.api.listProducts(options));
        commit('SET_STATUS', { status: 'ready' });
      } catch (error) {
        if (error instanceof RequestAbortedError) return;
        commit('SET_STATUS', { status: 'error', error: describeFailure('loadCatalog', error) });
      }
    },
    async fetchProduct({ commit }, payload: { slug: string } & RequestOptions) {
      commit('SET_STATUS', { status: 'loading' });
      try {
        commit(
          'UPSERT_PRODUCT',
          await deps.api.getProduct(payload.slug, { signal: payload.signal }),
        );
        commit('SET_NOT_FOUND', false);
        commit('SET_STATUS', { status: 'ready' });
      } catch (error) {
        if (error instanceof RequestAbortedError) return;
        commit('SET_NOT_FOUND', error instanceof ApiError && error.status === 404);
        commit('SET_STATUS', { status: 'error', error: describeFailure('loadProduct', error) });
      }
    },
    async fetchDeliveryOptions({ commit }, options?: RequestOptions) {
      try {
        commit('SET_DELIVERY', await deps.api.getDeliveryOptions(options));
      } catch (error) {
        if (!(error instanceof RequestAbortedError)) throw error;
      }
    },
    applyStock({ commit }, payload: { productId: string; stock: number }) {
      commit('SET_STOCK', payload);
    },
  };
}
