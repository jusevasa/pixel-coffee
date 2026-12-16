import { MAX_ITEMS, MAX_QUANTITY } from '@/modules/checkout/domain/constants/checkout.constants';
import { OrderItem } from '@/modules/checkout/domain/interfaces/order-item.interface';
import { Result } from '@/shared/types/result.types';
import { err, ok } from '@/shared/utils/result';

export function parseQuantity(raw: number): Result<number, string> {
  if (!Number.isInteger(raw) || raw < 1 || raw > MAX_QUANTITY) {
    return err(`La cantidad debe ser de 1 a ${MAX_QUANTITY}`);
  }
  return ok(raw);
}

export function parseItems(raw: readonly OrderItem[]): Result<OrderItem[], string> {
  if (raw.length < 1 || raw.length > MAX_ITEMS) {
    return err(`La compra debe tener de 1 a ${MAX_ITEMS} obras`);
  }
  const items = raw.map((item) => ({
    productId: item.productId.toLowerCase(),
    quantity: item.quantity,
  }));
  if (new Set(items.map((item) => item.productId)).size < items.length) {
    return err('Cada obra puede ir una sola vez');
  }
  for (const item of items) {
    const quantity = parseQuantity(item.quantity);
    if (!quantity.ok) return quantity;
  }
  return ok(items);
}
