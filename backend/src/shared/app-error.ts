export type ConflictReason = 'DUPLICATE_IDEMPOTENCY_KEY' | 'EDITION_EXHAUSTED';

export type AppError =
  | { kind: 'Validation'; message: string; fields: Record<string, string> }
  | { kind: 'NotFound'; message: string; entity: 'Product' | 'Transaction' }
  | { kind: 'OutOfStock'; message: string }
  | { kind: 'IdempotencyConflict'; message: string }
  | { kind: 'PaymentRejected'; message: string }
  | { kind: 'GatewayUnavailable'; message: string }
  | { kind: 'Conflict'; message: string; reason: ConflictReason }
  | { kind: 'Unauthorized'; message: string };

export const AppErrors = {
  validation(fields: Record<string, string>): AppError {
    return { kind: 'Validation', message: 'Hay datos inválidos', fields };
  },
  notFound(entity: 'Product' | 'Transaction'): AppError {
    return { kind: 'NotFound', message: 'No encontramos lo que buscas', entity };
  },
  outOfStock(): AppError {
    return { kind: 'OutOfStock', message: 'No hay suficientes copias disponibles' };
  },
  idempotencyConflict(): AppError {
    return { kind: 'IdempotencyConflict', message: 'Esta solicitud ya se usó con otros datos' };
  },
  paymentRejected(): AppError {
    return { kind: 'PaymentRejected', message: 'Wompi rechazó la solicitud de pago' };
  },
  gatewayUnavailable(): AppError {
    return {
      kind: 'GatewayUnavailable',
      message: 'La pasarela de pagos no responde, intenta de nuevo',
    };
  },
  conflict(reason: ConflictReason): AppError {
    return {
      kind: 'Conflict',
      message: 'La operación entra en conflicto con el estado actual',
      reason,
    };
  },
  unauthorized(): AppError {
    return { kind: 'Unauthorized', message: 'No autorizado' };
  },
};
