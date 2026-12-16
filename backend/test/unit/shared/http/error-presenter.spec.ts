import { AppErrors } from '@/shared/errors/app-errors';
import { toHttpError } from '@/shared/http/error-presenter';
import { StockShortage } from '@/shared/interfaces/stock-shortage.interface';
import { AppError } from '@/shared/types/app-error.types';

const SHORTAGES: StockShortage[] = [
  { productId: '0b7f5a3e-6a1c-4c53-9a3f-2f4f3f0c9d11', requested: 3, available: 2 },
  { productId: '9c1d2e3f-6a1c-4c53-9a3f-2f4f3f0c9d11', requested: 1, available: 0 },
];

const table: Array<[string, AppError, number, string]> = [
  ['Validation', AppErrors.validation({ email: 'Correo inválido' }), 400, 'VALIDATION_ERROR'],
  ['NotFound', AppErrors.notFound('Product'), 404, 'NOT_FOUND'],
  ['OutOfStock', AppErrors.outOfStock(SHORTAGES), 409, 'OUT_OF_STOCK'],
  ['IdempotencyConflict', AppErrors.idempotencyConflict(), 422, 'IDEMPOTENCY_CONFLICT'],
  ['PaymentRejected', AppErrors.paymentRejected(), 422, 'PAYMENT_REJECTED'],
  ['GatewayUnavailable', AppErrors.gatewayUnavailable(), 502, 'GATEWAY_UNAVAILABLE'],
  ['Conflict', AppErrors.conflict('EDITION_EXHAUSTED'), 409, 'CONFLICT'],
  ['Unauthorized', AppErrors.unauthorized(), 401, 'UNAUTHORIZED'],
];

describe('toHttpError', () => {
  it.each(table)('maps %s', (_kind, error, status, code) => {
    const result = toHttpError(error);
    expect(result.status).toBe(status);
    expect(result.body.error.code).toBe(code);
    expect(result.body.error.message).toBe(error.message);
  });

  it('includes fields only for validation errors', () => {
    expect(toHttpError(AppErrors.validation({ email: 'x' })).body.error.fields).toEqual({
      email: 'x',
    });
    expect(toHttpError(AppErrors.outOfStock(SHORTAGES)).body.error).not.toHaveProperty('fields');
  });

  it('a 409 OUT_OF_STOCK body carries every shortage', () => {
    expect(toHttpError(AppErrors.outOfStock(SHORTAGES))).toEqual({
      status: 409,
      body: {
        error: {
          code: 'OUT_OF_STOCK',
          message: 'No hay suficientes copias disponibles',
          shortages: SHORTAGES,
        },
      },
    });
  });

  it('includes shortages only for out of stock errors', () => {
    expect(toHttpError(AppErrors.conflict('EDITION_EXHAUSTED')).body.error).not.toHaveProperty(
      'shortages',
    );
    expect(toHttpError(AppErrors.validation({ email: 'x' })).body.error).not.toHaveProperty(
      'shortages',
    );
  });

  it('uses the Spanish messages', () => {
    expect(AppErrors.validation({}).message).toBe('Hay datos inválidos');
    expect(AppErrors.notFound('Transaction').message).toBe('No encontramos lo que buscas');
    expect(AppErrors.outOfStock([]).message).toBe('No hay suficientes copias disponibles');
    expect(AppErrors.idempotencyConflict().message).toBe(
      'Esta solicitud ya se usó con otros datos',
    );
    expect(AppErrors.paymentRejected().message).toBe('La pasarela rechazó la solicitud de pago');
    expect(AppErrors.gatewayUnavailable().message).toBe(
      'La pasarela de pagos no responde, intenta de nuevo',
    );
    expect(AppErrors.conflict('DUPLICATE_IDEMPOTENCY_KEY').message).toBe(
      'La operación entra en conflicto con el estado actual',
    );
    expect(AppErrors.unauthorized().message).toBe('No autorizado');
  });
});
