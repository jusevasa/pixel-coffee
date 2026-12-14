import { timingSafeEqual } from 'node:crypto';
import { ForbiddenException } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function originVerifyMiddleware(secret: string | null) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (secret === null) {
      next();
      return;
    }
    const header = req.headers['x-origin-verify'];
    const provided = typeof header === 'string' ? header : '';
    if (!safeEqual(provided, secret)) {
      next(new ForbiddenException());
      return;
    }
    next();
  };
}
