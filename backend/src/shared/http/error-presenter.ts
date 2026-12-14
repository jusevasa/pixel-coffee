import { AppError } from '@/shared/app-error';

export interface ErrorBody {
  error: { code: string; message: string; fields?: Record<string, string> };
}

const STATUS_AND_CODE: Record<AppError['kind'], { status: number; code: string }> = {
  Validation: { status: 400, code: 'VALIDATION_ERROR' },
  NotFound: { status: 404, code: 'NOT_FOUND' },
  OutOfStock: { status: 409, code: 'OUT_OF_STOCK' },
  IdempotencyConflict: { status: 422, code: 'IDEMPOTENCY_CONFLICT' },
  PaymentRejected: { status: 422, code: 'PAYMENT_REJECTED' },
  GatewayUnavailable: { status: 502, code: 'GATEWAY_UNAVAILABLE' },
  Conflict: { status: 409, code: 'CONFLICT' },
  Unauthorized: { status: 401, code: 'UNAUTHORIZED' },
};

export function toHttpError(e: AppError): { status: number; body: ErrorBody } {
  const { status, code } = STATUS_AND_CODE[e.kind];
  const error: ErrorBody['error'] = { code, message: e.message };
  if (e.kind === 'Validation') error.fields = e.fields;
  return { status, body: { error } };
}
