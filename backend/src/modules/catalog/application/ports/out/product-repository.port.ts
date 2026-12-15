import { ProductRecord } from '@/modules/catalog/domain/product';

export interface ProductRepository {
  findAll(): Promise<ProductRecord[]>;
  findBySlug(slug: string): Promise<ProductRecord | null>;
  findById(id: string): Promise<ProductRecord | null>;
  findByIds(ids: readonly string[]): Promise<ProductRecord[]>;
}

export const PRODUCT_REPOSITORY = Symbol('PRODUCT_REPOSITORY');
