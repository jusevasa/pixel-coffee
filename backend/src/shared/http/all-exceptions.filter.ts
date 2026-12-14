import { ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import type { Response } from 'express';
import { AppErrorException } from '@/shared/http/app-error.exception';
import { toHttpError } from '@/shared/http/error-presenter';
import type { HttpError } from '@/shared/http/http-error.interface';
import { HTTP_STATUS_TRANSLATIONS } from '@/shared/http/http-status-translations.map';

function plain(status: number, code: string, message: string): HttpError {
  return { status, body: { error: { code, message } } };
}

function fromStatus(status: number, response: unknown): HttpError | null {
  return HTTP_STATUS_TRANSLATIONS[status]?.(response) ?? null;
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

  private translate(exception: unknown): HttpError {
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
