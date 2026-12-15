import type { MutationTree } from 'vuex';
import type { Product } from '@/services/types/product';
import type { CatalogState } from '@/store/modules/catalog/state';

function replaceProduct(list: Product[], product: Product): Product[] {
  const exists = list.some((item) => item.id === product.id);
  if (!exists) return [...list, product];
  return list.map((item) => (item.id === product.id ? product : item));
}

export const catalogMutations: MutationTree<CatalogState> = {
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
};
