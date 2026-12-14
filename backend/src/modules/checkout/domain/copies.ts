import { AppError } from '@/shared/app-error.types';
import { AppErrors } from '@/shared/app-errors';
import { err, ok } from '@/shared/result';
import { Result } from '@/shared/result.types';

export function assignCopies(input: {
  nextCopyNumber: number;
  quantity: number;
  editionSize: number;
}): Result<number[], AppError> {
  const last = input.nextCopyNumber + input.quantity - 1;
  if (last > input.editionSize) return err(AppErrors.conflict('EDITION_EXHAUSTED'));
  return ok(Array.from({ length: input.quantity }, (_, i) => input.nextCopyNumber + i));
}
