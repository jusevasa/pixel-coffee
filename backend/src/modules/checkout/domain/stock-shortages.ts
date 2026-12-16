import { OrderItem } from '@/modules/checkout/domain/records/order-item';
import { StockShortage } from '@/shared/interfaces/stock-shortage.interface';

export function findShortages(
  items: readonly OrderItem[],
  stockById: ReadonlyMap<string, number>,
): StockShortage[] {
  return items.flatMap((item) => {
    const available = stockById.get(item.productId) ?? 0;
    if (available >= item.quantity) return [];
    return [{ productId: item.productId, requested: item.quantity, available }];
  });
}
