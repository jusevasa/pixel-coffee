import type { AppError } from '@/shared/types/app-error.types';

export class AppErrorException extends Error {
  constructor(readonly error: AppError) {
    super(error.message);
  }
}
