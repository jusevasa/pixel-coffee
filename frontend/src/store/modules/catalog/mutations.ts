import type { Product } from '@/services/types/product';
import type { CatalogState } from '@/store/modules/catalog/state';
import type { MutationHandlers } from '@/store/types/store-helpers';

export interface StatusPayload {
  status: CatalogState['status'];
  error?: string | null;
}

export interface StockPayload {
  productId: string;
  stock: number;
}

export interface CatalogMutations {
  SET_STATUS: (payload: StatusPayload) => void;
  SET_NOT_FOUND: (value: boolean) => void;
  SET_PRODUCTS: (products: Product[]) => void;
  UPSERT_PRODUCT: (product: Product) => void;
  SET_DELIVERY: (delivery: CatalogState['delivery']) => void;
  SET_STOCK: (payload: StockPayload) => void;
}

function replaceProduct(list: Product[], product: Product): Product[] {
  const exists = list.some((item) => item.id === product.id);
  if (!exists) return [...list, product];
  return list.map((item) => (item.id === product.id ? product : item));
}

export const catalogMutations: MutationHandlers<CatalogState, CatalogMutations> = {
  SET_STATUS(state, payload) {
    state.status = payload.status;
    state.error = payload.error ?? null;
  },
  SET_NOT_FOUND(state, value) {
    state.notFound = value;
  },
  SET_PRODUCTS(state, products) {
    state.products = products;
    state.listed = true;
  },
  UPSERT_PRODUCT(state, product) {
    state.products = replaceProduct(state.products, product);
    state.current = product;
  },
  SET_DELIVERY(state, delivery) {
    state.delivery = delivery;
  },
  SET_STOCK(state, payload) {
    const target = state.products.find((item) => item.id === payload.productId);
    if (target) target.stock = payload.stock;
    if (state.current?.id === payload.productId) state.current.stock = payload.stock;
  },
};
