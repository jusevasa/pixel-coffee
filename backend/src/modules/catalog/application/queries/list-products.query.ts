import { ProductFilters } from '@/modules/catalog/domain/interfaces/product-filters.interface';

export interface ListProductsQuery {
  filters: ProductFilters;
}
