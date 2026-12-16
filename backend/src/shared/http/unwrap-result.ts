import { AppErrorException } from '@/shared/http/app-error.exception';
import type { AppError } from '@/shared/types/app-error.types';
import type { Result } from '@/shared/types/result.types';

export function unwrapResult<T>(result: Result<T, AppError>): T {
  if (result.ok) return result.value;
  throw new AppErrorException(result.error);
}
