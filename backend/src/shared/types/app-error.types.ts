import type { StockShortage } from '@/shared/interfaces/stock-shortage.interface';

export type ConflictReason = 'DUPLICATE_IDEMPOTENCY_KEY' | 'EDITION_EXHAUSTED';

export type AppError =
  | { kind: 'Validation'; message: string; fields: Record<string, string> }
  | { kind: 'NotFound'; message: string; entity: 'Product' | 'Transaction' }
  | { kind: 'OutOfStock'; message: string; shortages: StockShortage[] }
  | { kind: 'IdempotencyConflict'; message: string }
  | { kind: 'PaymentRejected'; message: string }
  | { kind: 'GatewayUnavailable'; message: string }
  | { kind: 'Conflict'; message: string; reason: ConflictReason }
  | { kind: 'Unauthorized'; message: string };
