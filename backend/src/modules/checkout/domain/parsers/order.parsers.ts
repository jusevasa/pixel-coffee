import { MAX_QUANTITY } from '@/modules/checkout/domain/checkout.constants';
import { err, ok } from '@/shared/result';
import { Result } from '@/shared/result.types';

export function parseQuantity(raw: number): Result<number, string> {
  if (!Number.isInteger(raw) || raw < 1 || raw > MAX_QUANTITY) {
    return err(`La cantidad debe ser de 1 a ${MAX_QUANTITY}`);
  }
  return ok(raw);
}
