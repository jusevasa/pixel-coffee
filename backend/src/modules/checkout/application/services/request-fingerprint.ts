import { createHash } from 'node:crypto';
import { CreateTransactionPayload } from '@/modules/checkout/application/commands/create-transaction.command';
import { sortByProduct } from '@/modules/checkout/domain/services/order-items';

function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value)
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        .map(([key, inner]) => [key, canonical(inner)]),
    );
  }
  return value;
}

export function fingerprint(input: CreateTransactionPayload): string {
  const payment = {
    cardToken: input.payment.cardToken,
    installments: input.payment.installments,
    brand: input.payment.brand,
    last4: input.payment.last4,
  };
  return createHash('sha256')
    .update(
      JSON.stringify(
        canonical({
          items: sortByProduct(input.items),
          customer: input.customer,
          delivery: input.delivery,
          payment,
        }),
      ),
    )
    .digest('hex');
}
