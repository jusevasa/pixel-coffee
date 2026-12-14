import { AppError } from '@/shared/app-error.types';
import { AppErrors } from '@/shared/app-errors';
import { toHttpError } from '@/shared/http/error-presenter';

const table: Array<[string, AppError, number, string]> = [
  ['Validation', AppErrors.validation({ email: 'Correo inválido' }), 400, 'VALIDATION_ERROR'],
  ['NotFound', AppErrors.notFound('Product'), 404, 'NOT_FOUND'],
  ['OutOfStock', AppErrors.outOfStock(), 409, 'OUT_OF_STOCK'],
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
    expect(toHttpError(AppErrors.outOfStock()).body.error).not.toHaveProperty('fields');
  });

  it('uses the Spanish messages', () => {
    expect(AppErrors.validation({}).message).toBe('Hay datos inválidos');
    expect(AppErrors.notFound('Transaction').message).toBe('No encontramos lo que buscas');
    expect(AppErrors.outOfStock().message).toBe('No hay suficientes copias disponibles');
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
