import type { HttpError } from '@/shared/http/http-error.interface';

export function plainHttpError(status: number, code: string, message: string): HttpError {
  return { status, body: { error: { code, message } } };
}
