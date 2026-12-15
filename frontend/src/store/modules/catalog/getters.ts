import type { GetterTree } from 'vuex';
import type { CatalogState } from '@/store/modules/catalog/state';
import type { RootState } from '@/store/types/root-state';

export const catalogGetters: GetterTree<CatalogState, RootState> = {
  productBySlug: (state) => (slug: string) =>
    state.products.find((product) => product.slug === slug) ?? null,
  cities: (state) => state.delivery?.cities ?? [],
};
