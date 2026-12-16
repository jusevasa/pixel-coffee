import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';

const BEARER = /^Bearer ([A-Za-z0-9_-]{20,128})$/;

export const OrderToken = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): string | null => {
    const header = ctx.switchToHttp().getRequest<Request>().headers.authorization;
    return typeof header === 'string' ? (BEARER.exec(header)?.[1] ?? null) : null;
  },
);
