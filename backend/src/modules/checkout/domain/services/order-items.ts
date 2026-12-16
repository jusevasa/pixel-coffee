import { ProductRecord } from '@/modules/catalog/domain/interfaces/product.interface';
import { OrderItem } from '@/modules/checkout/domain/interfaces/order-item.interface';

function compareIds(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

export function sortByProduct<T extends { productId: string }>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => compareIds(a.productId, b.productId));
}

export function withPriceAndStock(
  items: readonly OrderItem[],
  products: readonly ProductRecord[],
): (OrderItem & { unitPriceInCents: number; available: number })[] {
  return items.flatMap((item) =>
    products
      .filter((product) => product.id === item.productId)
      .map((product) => ({
        ...item,
        unitPriceInCents: product.priceInCents,
        available: product.stock,
      })),
  );
}
