import { AppError } from '@/shared/app-error';
import { Result } from '@/shared/result';

export class AppErrorException extends Error {
  constructor(readonly error: AppError) {
    super(error.message);
  }
}

export function unwrapResult<T>(result: Result<T, AppError>): T {
  if (result.ok) return result.value;
  throw new AppErrorException(result.error);
}
