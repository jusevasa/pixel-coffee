import { AppErrors } from '@/shared/errors/app-errors';
import { toHttpError } from '@/shared/http/error-presenter';
import type { HttpError } from '@/shared/http/http-error.interface';
import { plainHttpError } from '@/shared/http/plain-http-error';

function fieldsOf(response: unknown): Record<string, string> {
  if (typeof response === 'object' && response !== null && 'fields' in response) {
    const { fields } = response;
    if (typeof fields === 'object' && fields !== null) return fields as Record<string, string>;
  }
  return {};
}

export const HTTP_STATUS_TRANSLATIONS: Readonly<
  Partial<Record<number, (response: unknown) => HttpError>>
> = {
  400: (response) => toHttpError(AppErrors.validation(fieldsOf(response))),
  401: () => toHttpError(AppErrors.unauthorized()),
  403: () => plainHttpError(403, 'FORBIDDEN', 'Acceso denegado'),
  404: () => toHttpError(AppErrors.notFound('Product')),
  413: () => plainHttpError(413, 'PAYLOAD_TOO_LARGE', 'La solicitud es demasiado grande'),
  429: () =>
    plainHttpError(429, 'RATE_LIMITED', 'Demasiadas solicitudes, intenta de nuevo más tarde'),
};
