import type { ErrorCode } from '@/domain/errors/error-code.types';

export const ATTEMPT_RELEASING_CODES: readonly ErrorCode[] = [
  'VALIDATION_ERROR',
  'NOT_FOUND',
  'OUT_OF_STOCK',
];
