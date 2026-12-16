import { APP_ERROR_HTTP } from '@/shared/http/app-error-http.map';
import type { ErrorBody } from '@/shared/http/error-body.interface';
import type { HttpError } from '@/shared/http/http-error.interface';
import type { AppError } from '@/shared/types/app-error.types';

export function toHttpError(e: AppError): HttpError {
  const { status, code } = APP_ERROR_HTTP[e.kind];
  const error: ErrorBody['error'] = { code, message: e.message };
  if (e.kind === 'Validation') error.fields = e.fields;
  if (e.kind === 'OutOfStock') error.shortages = e.shortages;
  return { status, body: { error } };
}
