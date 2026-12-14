import type { AppError } from '@/shared/app-error.types';
import { AppErrorException } from '@/shared/http/app-error.exception';
import type { Result } from '@/shared/result.types';

export function unwrapResult<T>(result: Result<T, AppError>): T {
  if (result.ok) return result.value;
  throw new AppErrorException(result.error);
}
