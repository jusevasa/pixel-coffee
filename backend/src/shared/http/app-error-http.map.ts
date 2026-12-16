import type { AppError } from '@/shared/types/app-error.types';

export const APP_ERROR_HTTP: Readonly<Record<AppError['kind'], { status: number; code: string }>> =
  {
    Validation: { status: 400, code: 'VALIDATION_ERROR' },
    NotFound: { status: 404, code: 'NOT_FOUND' },
    OutOfStock: { status: 409, code: 'OUT_OF_STOCK' },
    IdempotencyConflict: { status: 422, code: 'IDEMPOTENCY_CONFLICT' },
    PaymentRejected: { status: 422, code: 'PAYMENT_REJECTED' },
    GatewayUnavailable: { status: 502, code: 'GATEWAY_UNAVAILABLE' },
    Conflict: { status: 409, code: 'CONFLICT' },
    Unauthorized: { status: 401, code: 'UNAUTHORIZED' },
  };
