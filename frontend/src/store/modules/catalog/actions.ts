import { ApiError } from '@/services/api/api.error';
import { RequestAbortedError } from '@/services/api/request-aborted.error';
import type { RequestOptions } from '@/services/api/request-options.types';
import { describeFailure } from '@/services/errors/describe-failure';
import type { CatalogGetters } from '@/store/modules/catalog/getters';
import type { CatalogMutations, StockPayload } from '@/store/modules/catalog/mutations';
import type { CatalogState } from '@/store/modules/catalog/state';
import type { StoreDeps } from '@/store/types/store-deps';
import type { ActionHandlers, ModuleContext } from '@/store/types/store-helpers';

export type FetchProductPayload = { slug: string } & RequestOptions;

export interface CatalogActions {
  fetchProducts: (options?: RequestOptions) => Promise<void>;
  fetchProduct: (payload: FetchProductPayload) => Promise<void>;
  fetchDeliveryOptions: (options?: RequestOptions) => Promise<void>;
  applyStock: (payload: StockPayload) => void;
}

export type CatalogContext = ModuleContext<
  CatalogState,
  CatalogMutations,
  CatalogActions,
  CatalogGetters
>;

export function createCatalogActions(
  deps: StoreDeps,
): ActionHandlers<CatalogContext, CatalogActions> {
  return {
    async fetchProducts({ commit }, options) {
      commit('SET_STATUS', { status: 'loading' });
      try {
        commit('SET_PRODUCTS', await deps.api.listProducts(options));
        commit('SET_STATUS', { status: 'ready' });
      } catch (error) {
        if (error instanceof RequestAbortedError) return;
        commit('SET_STATUS', { status: 'error', error: describeFailure('loadCatalog', error) });
      }
    },
    async fetchProduct({ commit }, payload) {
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
    async fetchDeliveryOptions({ commit }, options) {
      try {
        commit('SET_DELIVERY', await deps.api.getDeliveryOptions(options));
      } catch (error) {
        if (!(error instanceof RequestAbortedError)) throw error;
      }
    },
    applyStock({ commit }, payload) {
      commit('SET_STOCK', payload);
    },
  };
}
