import { ProductRecord } from '@/modules/catalog/domain/interfaces/product.interface';
import { ProductFilters } from '@/modules/catalog/domain/interfaces/product-filters.interface';

export abstract class ProductReader {
  abstract findMatching(filters: ProductFilters): Promise<ProductRecord[]>;
  abstract findBySlug(slug: string): Promise<ProductRecord | null>;
  abstract findById(id: string): Promise<ProductRecord | null>;
  abstract findByIds(ids: readonly string[]): Promise<ProductRecord[]>;
}
