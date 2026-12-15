import {
  MANY_COPIES_MESSAGE,
  ORDER_VIEW_COPY,
  REVIEW_MESSAGE,
  WORKS_LABEL,
} from '@/domain/order/order-view.map';
import type { OrderViewKind } from '@/domain/order/order-view.types';

export function copiesInOrder(items: readonly { quantity: number }[]): number {
  return items.reduce((total, item) => total + item.quantity, 0);
}

export function orderMessage(view: OrderViewKind, copyCount: number): string | null {
  const singular = ORDER_VIEW_COPY[view].message;
  if (copyCount <= 1) return singular;
  return MANY_COPIES_MESSAGE[view] ?? singular;
}

export function reviewMessage(copyCount: number): string {
  return copyCount > 1 ? REVIEW_MESSAGE.many : REVIEW_MESSAGE.one;
}

export function worksLabel(workCount: number): string {
  return workCount > 1 ? WORKS_LABEL.many : WORKS_LABEL.one;
}
