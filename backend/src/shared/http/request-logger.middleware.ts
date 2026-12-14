import { Logger } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

export function requestLoggerMiddleware() {
  const logger = new Logger('HTTP');
  return (req: Request, res: Response, next: NextFunction): void => {
    const startedAt = process.hrtime.bigint();
    res.on('finish', () => {
      const elapsedMs = Number((process.hrtime.bigint() - startedAt) / 1_000_000n);
      const path = req.originalUrl.split('?')[0];
      logger.log(`${req.method} ${path} ${res.statusCode} ${elapsedMs}ms`);
    });
    next();
  };
}
