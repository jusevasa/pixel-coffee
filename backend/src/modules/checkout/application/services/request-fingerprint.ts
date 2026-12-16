import { createHash } from 'node:crypto';
import { CreateTransactionInput } from '@/modules/checkout/application/ports/in/create-transaction.input';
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

export function fingerprint(input: CreateTransactionInput): string {
  const payment = {
    cardToken: input.payment.cardToken,
    installments: input.payment.installments,
    brand: input.payment.brand,
    last4: input.payment.last4,
  };
  return createHash('sha256')
    .update(JSON.stringify(canonical({ ...input, items: sortByProduct(input.items), payment })))
    .digest('hex');
}
