import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import type { Response } from 'express';
import { AppErrors } from '@/shared/app-error';
import { ErrorBody, toHttpError } from './error-presenter';
import { AppErrorException } from './result-to-http';

interface Translated {
  status: number;
  body: ErrorBody;
}

function plain(status: number, code: string, message: string): Translated {
  return { status, body: { error: { code, message } } };
}

function validation(fields: Record<string, string>): Translated {
  return toHttpError(AppErrors.validation(fields));
}

function fieldsOf(response: unknown): Record<string, string> {
  if (typeof response === 'object' && response !== null && 'fields' in response) {
    const { fields } = response;
    if (typeof fields === 'object' && fields !== null) return fields as Record<string, string>;
  }
  return {};
}

function fromStatus(status: number, response: unknown): Translated | null {
  switch (status) {
    case 400:
      return validation(fieldsOf(response));
    case 401:
      return toHttpError(AppErrors.unauthorized());
    case 403:
      return plain(403, 'FORBIDDEN', 'Acceso denegado');
    case 404:
      return toHttpError(AppErrors.notFound('Product'));
    case 413:
      return plain(413, 'PAYLOAD_TOO_LARGE', 'La solicitud es demasiado grande');
    case 429:
      return plain(429, 'RATE_LIMITED', 'Demasiadas solicitudes, intenta de nuevo más tarde');
    default:
      return null;
  }
}

function statusOfParserError(exception: unknown): number | null {
  if (typeof exception !== 'object' || exception === null) return null;
  const { type, status } = exception as { type?: unknown; status?: unknown };
  const isParserError = typeof type === 'string' && type.startsWith('entity.');
  return isParserError && typeof status === 'number' ? status : null;
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    const translated = this.translate(exception);
    response.status(translated.status).json(translated.body);
  }

  private translate(exception: unknown): Translated {
    if (exception instanceof AppErrorException) return toHttpError(exception.error);
    if (exception instanceof HttpException) {
      const translated = fromStatus(exception.getStatus(), exception.getResponse());
      if (translated) return translated;
    }
    const parserStatus = statusOfParserError(exception);
    if (parserStatus !== null) {
      const translated = fromStatus(parserStatus, undefined);
      if (translated) return translated;
    }
    const stack = exception instanceof Error ? exception.stack : String(exception);
    this.logger.error(stack);
    return plain(500, 'INTERNAL_ERROR', 'Ocurrió un error inesperado');
  }
}
