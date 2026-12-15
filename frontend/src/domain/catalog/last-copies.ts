import { LOW_STOCK } from '@/domain/stock/stock.constants';
import type { Product } from '@/services/types/product';

export function lastCopies(products: readonly Product[]): Product[] {
  return products.filter((product) => product.stock >= 1 && product.stock <= LOW_STOCK);
}
