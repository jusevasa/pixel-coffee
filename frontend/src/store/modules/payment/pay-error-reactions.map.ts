import type { ErrorCode } from '@/domain/errors/error-code.types';
import { FAILURE_COPY } from '@/domain/errors/failure-copy.map';
import type { ApiError } from '@/services/api/api.error';
import { mapServerFields } from '@/store/modules/payment/map-server-fields';
import type { PaymentCtx } from '@/store/modules/payment/payment.types';

async function handleOutOfStock(
  { state, commit, dispatch }: PaymentCtx,
  error: ApiError,
): Promise<void> {
  const notice: string | null = await dispatch('cart/applyShortages', error.shortages, {
    root: true,
  });
  await dispatch('ui/queueNotice', notice ?? FAILURE_COPY.pay.byCode.OUT_OF_STOCK, { root: true });
  if (!state.payAttempted) commit('SET_IDEMPOTENCY_KEY', null);
  await dispatch('checkout/requestQuote', undefined, { root: true });
  await dispatch('ensureIdempotencyKey');
}

async function handleValidation({ commit, dispatch }: PaymentCtx, error: ApiError): Promise<void> {
  const mapped = mapServerFields(error.fields);
  if (Object.keys(mapped).length === 0) {
    commit('SET_ERROR', FAILURE_COPY.pay.byCode.VALIDATION_ERROR);
    return;
  }
  commit('checkout/SET_SERVER_ERRORS', mapped, { root: true });
  await dispatch('checkout/editStep', 'delivery', { root: true });
}

async function handleIdempotencyConflict({ commit }: PaymentCtx): Promise<void> {
  commit('SET_ERROR', FAILURE_COPY.pay.byCode.IDEMPOTENCY_CONFLICT);
}

export const PAY_ERROR_REACTIONS: Readonly<
  Partial<Record<ErrorCode, (ctx: PaymentCtx, error: ApiError) => Promise<void>>>
> = {
  OUT_OF_STOCK: handleOutOfStock,
  VALIDATION_ERROR: handleValidation,
  IDEMPOTENCY_CONFLICT: handleIdempotencyConflict,
};
