import { anApiError, anOutOfStockError } from '@tests/support/factories/api-error.factory';
import { describe, expect, it, vi } from 'vitest';
import { PAY_ERROR_REACTIONS } from '@/store/modules/payment/pay-error-reactions.map';
import type { PaymentCtx } from '@/store/modules/payment/payment.types';

type Call = [string, string, unknown?, unknown?];

function fakeCtx(answers: Record<string, unknown> = {}, payAttempted = false) {
  const calls: Call[] = [];
  const commit = vi.fn((type: string, payload?: unknown, options?: unknown) => {
    calls.push(['commit', type, payload, options]);
  });
  const dispatch = vi.fn(async (type: string, payload?: unknown, options?: unknown) => {
    calls.push(['dispatch', type, payload, options]);
    return answers[type];
  });
  const ctx = { state: { payAttempted }, commit, dispatch } as unknown as PaymentCtx;
  return { ctx, calls };
}

const ROOT = { root: true };

describe('PAY_ERROR_REACTIONS', () => {
  it('reacts to exactly the three codes the payment step handles', () => {
    expect(Object.keys(PAY_ERROR_REACTIONS).sort()).toEqual([
      'IDEMPOTENCY_CONFLICT',
      'OUT_OF_STOCK',
      'VALIDATION_ERROR',
    ]);
  });

  it('OUT_OF_STOCK adjusts the cart, tells what changed, renews the key after quoting again', async () => {
    const shortages = [{ productId: 'p1', requested: 2, available: 1 }];
    const notice = 'Ajustamos tu carrito: Aurora bajó a 1 copia.';
    const { ctx, calls } = fakeCtx({ 'cart/applyShortages': notice });
    await PAY_ERROR_REACTIONS.OUT_OF_STOCK?.(ctx, anOutOfStockError(shortages));
    expect(calls).toEqual([
      ['dispatch', 'cart/applyShortages', shortages, ROOT],
      ['dispatch', 'ui/queueNotice', notice, ROOT],
      ['commit', 'SET_IDEMPOTENCY_KEY', null, undefined],
      ['dispatch', 'checkout/requestQuote', undefined, ROOT],
      ['dispatch', 'ensureIdempotencyKey', undefined, undefined],
    ]);
  });

  it('OUT_OF_STOCK falls back to the payment notice when the cart did not change', async () => {
    const { ctx, calls } = fakeCtx({ 'cart/applyShortages': null });
    await PAY_ERROR_REACTIONS.OUT_OF_STOCK?.(ctx, anApiError(409, 'OUT_OF_STOCK'));
    expect(calls[1]).toEqual([
      'dispatch',
      'ui/queueNotice',
      'Se agotaron las copias mientras pagabas. Revisa el stock.',
      ROOT,
    ]);
  });

  it('OUT_OF_STOCK keeps the key while an earlier attempt is still unanswered', async () => {
    const { ctx, calls } = fakeCtx({ 'cart/applyShortages': null }, true);
    await PAY_ERROR_REACTIONS.OUT_OF_STOCK?.(ctx, anApiError(409, 'OUT_OF_STOCK'));
    expect(calls.map(([kind, type]) => `${kind} ${type}`)).toEqual([
      'dispatch cart/applyShortages',
      'dispatch ui/queueNotice',
      'dispatch checkout/requestQuote',
      'dispatch ensureIdempotencyKey',
    ]);
  });

  it('VALIDATION_ERROR shows the server messages and goes back to the delivery step', async () => {
    const { ctx, calls } = fakeCtx();
    await PAY_ERROR_REACTIONS.VALIDATION_ERROR?.(
      ctx,
      anApiError(400, 'VALIDATION_ERROR', { 'customer.email': 'Correo inválido' }),
    );
    expect(calls).toEqual([
      ['commit', 'checkout/SET_SERVER_ERRORS', { email: 'Correo inválido' }, ROOT],
      ['dispatch', 'checkout/editStep', 'delivery', ROOT],
    ]);
  });

  it('VALIDATION_ERROR without a delivery field stays and shows the generic text', async () => {
    const { ctx, calls } = fakeCtx();
    await PAY_ERROR_REACTIONS.VALIDATION_ERROR?.(
      ctx,
      anApiError(400, 'VALIDATION_ERROR', { 'payment.cardToken': 'x' }),
    );
    expect(calls).toEqual([['commit', 'SET_ERROR', 'Hay datos inválidos', undefined]]);
  });

  it('IDEMPOTENCY_CONFLICT asks to keep the original data', async () => {
    const { ctx, calls } = fakeCtx();
    await PAY_ERROR_REACTIONS.IDEMPOTENCY_CONFLICT?.(ctx, anApiError(422, 'IDEMPOTENCY_CONFLICT'));
    expect(calls).toEqual([
      [
        'commit',
        'SET_ERROR',
        'Ya enviamos un pago con estos datos. Deja los datos como estaban para continuar.',
        undefined,
      ],
    ]);
  });
});
