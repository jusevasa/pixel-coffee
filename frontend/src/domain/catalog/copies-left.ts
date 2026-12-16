import { t } from '@/i18n';
import type { Product } from '@/services/types/product';

export function copiesLeftLabel(product: Product): string {
  return `${product.name} · ${t('domain.left', product.stock)}`;
}
