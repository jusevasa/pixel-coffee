import { AppErrors } from '@/shared/errors/app-errors';
import { AppError } from '@/shared/types/app-error.types';
import { Result } from '@/shared/types/result.types';
import { err, ok } from '@/shared/utils/result';

export function assignCopies(input: {
  nextCopyNumber: number;
  quantity: number;
  editionSize: number;
}): Result<number[], AppError> {
  const last = input.nextCopyNumber + input.quantity - 1;
  if (last > input.editionSize) return err(AppErrors.conflict('EDITION_EXHAUSTED'));
  return ok(Array.from({ length: input.quantity }, (_, i) => input.nextCopyNumber + i));
}
