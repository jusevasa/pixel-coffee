import type { StockShortage } from '@/shared/interfaces/stock-shortage.interface';
import type { AppError, ConflictReason } from '@/shared/types/app-error.types';

export const AppErrors = {
  validation(fields: Record<string, string>): AppError {
    return { kind: 'Validation', message: 'Hay datos inválidos', fields };
  },
  notFound(entity: 'Product' | 'Transaction'): AppError {
    return { kind: 'NotFound', message: 'No encontramos lo que buscas', entity };
  },
  outOfStock(shortages: StockShortage[]): AppError {
    return { kind: 'OutOfStock', message: 'No hay suficientes copias disponibles', shortages };
  },
  idempotencyConflict(): AppError {
    return { kind: 'IdempotencyConflict', message: 'Esta solicitud ya se usó con otros datos' };
  },
  paymentRejected(): AppError {
    return { kind: 'PaymentRejected', message: 'La pasarela rechazó la solicitud de pago' };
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
