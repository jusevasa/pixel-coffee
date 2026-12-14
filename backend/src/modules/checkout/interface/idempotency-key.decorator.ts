import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { AppErrors } from '../../../shared/app-error';
import { AppErrorException } from '../../../shared/http/result-to-http';

const HEADER = 'Idempotency-Key';
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const IdempotencyKey = createParamDecorator((_data: unknown, ctx: ExecutionContext) => {
  const value = ctx.switchToHttp().getRequest<Request>().headers[HEADER.toLowerCase()];
  if (typeof value === 'string' && UUID_V4.test(value)) return value;
  throw new AppErrorException(
    AppErrors.validation({ [HEADER]: 'Se requiere un Idempotency-Key con formato uuid v4' }),
  );
});
