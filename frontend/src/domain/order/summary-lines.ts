import type { CartLine } from '@/domain/cart/cart-line';
import { copiesLabel } from '@/domain/order/copies';
import type { Quote } from '@/services/types/quote';
import type { TransactionItemView, TransactionView } from '@/services/types/transaction-view';

export interface SummaryLine {
  key: string;
  label: string;
  subtotalInCents: number;
}

export type SummaryAmounts = Pick<
  Quote,
  'subtotalInCents' | 'baseFeeInCents' | 'deliveryFeeInCents' | 'totalInCents' | 'cityName'
>;

export function cartSummaryLines(lines: CartLine[]): SummaryLine[] {
  return lines.map((line) => ({
    key: line.product.id,
    label: `${line.product.name} × ${line.quantity}`,
    subtotalInCents: line.subtotalInCents,
  }));
}

export function orderSummaryLines(items: TransactionItemView[]): SummaryLine[] {
  return items.map((item) => ({
    key: item.product.id,
    label:
      item.assignedCopies.length > 0
        ? `${item.product.name} · ${copiesLabel(item.assignedCopies)}`
        : `${item.product.name} × ${item.quantity}`,
    subtotalInCents: item.subtotalInCents,
  }));
}

export function orderAmounts(transaction: TransactionView): SummaryAmounts {
  const { subtotalInCents, baseFeeInCents, deliveryFeeInCents, totalInCents } = transaction.amounts;
  return {
    subtotalInCents,
    baseFeeInCents,
    deliveryFeeInCents,
    totalInCents,
    cityName: transaction.delivery.cityName,
  };
}
