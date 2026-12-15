import type { Product } from '@/services/types/product';

export function copiesLeftLabel(product: Product): string {
  const left = product.stock === 1 ? 'queda 1' : `quedan ${product.stock}`;
  return `${product.name} · ${left}`;
}
