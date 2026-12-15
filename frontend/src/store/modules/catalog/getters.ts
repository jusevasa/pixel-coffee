import type { City } from '@/services/types/delivery';
import type { Product } from '@/services/types/product';
import type { CatalogState } from '@/store/modules/catalog/state';
import type { GetterHandlers } from '@/store/types/store-helpers';

export interface CatalogGetters {
  productBySlug: (slug: string) => Product | null;
  cities: City[];
}

export const catalogGetters: GetterHandlers<CatalogState, CatalogGetters> = {
  productBySlug: (state) => (slug) =>
    state.products.find((product) => product.slug === slug) ?? null,
  cities: (state) => state.delivery?.cities ?? [],
};
