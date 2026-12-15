import { SHELF_SIZE } from '@/domain/catalog/home.constants';
import type { Product } from '@/services/types/product';

export function shelfWorks(products: readonly Product[]): Product[] {
  return products.filter((product) => product.stock > 0).slice(0, SHELF_SIZE);
}
