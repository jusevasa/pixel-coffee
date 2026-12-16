import { aProduct } from '@tests/support/factories/product.factory';
import {
  aTransactionItemView,
  aTransactionView,
} from '@tests/support/factories/transaction-view.factory';
import { describe, expect, it } from 'vitest';
import { cartSummaryLines, orderAmounts, orderSummaryLines } from '@/domain/order/summary-lines';

describe('summary lines', () => {
  it('labels cart lines with name and quantity', () => {
    const product = aProduct({ id: 'p1', name: 'Tinto espacial' });
    expect(cartSummaryLines([{ product, quantity: 2, subtotalInCents: 18_000_000 }])).toEqual([
      { key: 'p1', label: 'Tinto espacial × 2', subtotalInCents: 18_000_000 },
    ]);
  });

  it('labels order lines with their copies, or the quantity while none is assigned', () => {
    const items = [
      aTransactionItemView({ assignedCopies: [24, 25], quantity: 2, subtotalInCents: 11_000_000 }),
      aTransactionItemView({
        product: { ...aTransactionItemView().product, id: 'p2', name: 'Bruma' },
        assignedCopies: [],
        quantity: 1,
        subtotalInCents: 5_500_000,
      }),
    ];
    const lines = orderSummaryLines(items);
    expect(lines[0]?.label).toBe(`${items[0]?.product.name} · copias #24 y #25`);
    expect(lines[0]?.subtotalInCents).toBe(11_000_000);
    expect(lines[1]).toEqual({ key: 'p2', label: 'Bruma × 1', subtotalInCents: 5_500_000 });
  });

  it('takes the amounts and the city from the transaction', () => {
    const transaction = aTransactionView();
    expect(orderAmounts(transaction)).toEqual({
      subtotalInCents: transaction.amounts.subtotalInCents,
      baseFeeInCents: transaction.amounts.baseFeeInCents,
      deliveryFeeInCents: transaction.amounts.deliveryFeeInCents,
      totalInCents: transaction.amounts.totalInCents,
      cityName: 'Bogotá',
    });
  });
});
