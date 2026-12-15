import type { OrderItemInput } from '@/services/types/order-item';

function byProductId(left: OrderItemInput, right: OrderItemInput): number {
  return left.productId.localeCompare(right.productId);
}

export function quoteKey(items: readonly OrderItemInput[], cityCode: string): string {
  const sorted = [...items].sort(byProductId).map((item) => [item.productId, item.quantity]);
  return JSON.stringify([cityCode, sorted]);
}
