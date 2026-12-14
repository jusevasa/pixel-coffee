import type { Module } from 'vuex';
import { ApiError } from '@/services/api/api.error';
import { RequestAbortedError } from '@/services/api/request-aborted.error';
import type { RequestOptions } from '@/services/api/request-options.types';
import { describeFailure } from '@/services/errors/describe-failure';
import type { Product } from '@/services/types/product';
import type { CatalogState } from '@/store/types/catalog-state';
import type { RootState } from '@/store/types/root-state';
import type { StoreDeps } from '@/store/types/store-deps';

function replaceProduct(list: Product[], product: Product): Product[] {
  const exists = list.some((item) => item.id === product.id);
  if (!exists) return [...list, product];
  return list.map((item) => (item.id === product.id ? product : item));
}

export function createCatalogModule(deps: StoreDeps): Module<CatalogState, RootState> {
  return {
    namespaced: true,
    state: (): CatalogState => ({
      products: [],
      listed: false,
      current: null,
      delivery: null,
      status: 'idle',
      error: null,
      notFound: false,
    }),
    getters: {
      productBySlug: (state) => (slug: string) =>
        state.products.find((product) => product.slug === slug) ?? null,
      cities: (state) => state.delivery?.cities ?? [],
      baseFeeInCents: (state) => state.delivery?.baseFeeInCents ?? 0,
    },
    mutations: {
      SET_STATUS(state, payload: { status: CatalogState['status']; error?: string | null }) {
        state.status = payload.status;
        state.error = payload.error ?? null;
      },
      SET_NOT_FOUND(state, value: boolean) {
        state.notFound = value;
      },
      SET_PRODUCTS(state, products: Product[]) {
        state.products = products;
        state.listed = true;
      },
      UPSERT_PRODUCT(state, product: Product) {
        state.products = replaceProduct(state.products, product);
        state.current = product;
      },
      SET_DELIVERY(state, delivery: CatalogState['delivery']) {
        state.delivery = delivery;
      },
      SET_STOCK(state, payload: { productId: string; stock: number }) {
        const target = state.products.find((item) => item.id === payload.productId);
        if (target) target.stock = payload.stock;
        if (state.current?.id === payload.productId) state.current.stock = payload.stock;
      },
    },
    actions: {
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
    },
  };
}
