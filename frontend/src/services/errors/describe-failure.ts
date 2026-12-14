import type { FailureContext } from '@/domain/errors/failure-context.types';
import { FAILURE_COPY } from '@/domain/errors/failure-copy.map';
import { errorCodeOf } from '@/services/errors/error-code-of';

export function describeFailure(context: FailureContext, error: unknown): string {
  const copy = FAILURE_COPY[context];
  return copy.byCode[errorCodeOf(error)] ?? copy.fallback;
}
