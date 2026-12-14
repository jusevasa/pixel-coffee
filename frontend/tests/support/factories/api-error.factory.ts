import { ApiError } from '@/services/api/api.error';

export function anApiError(
  status: number,
  code: string,
  fields: Record<string, string> = {},
  message = 'Mensaje del servidor',
): ApiError {
  return new ApiError(status, code, message, fields);
}
