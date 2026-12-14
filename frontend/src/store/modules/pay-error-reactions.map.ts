import type { ErrorCode } from '@/domain/errors/error-code.types';
import { FAILURE_COPY } from '@/domain/errors/failure-copy.map';
import type { ApiError } from '@/services/api/api.error';
import { mapServerFields } from '@/store/modules/map-server-fields';
import type { PaymentCtx } from '@/store/modules/payment.types';

async function handleOutOfStock({ commit, dispatch, rootState }: PaymentCtx): Promise<void> {
  commit('checkout/SET_STEP', 'product', { root: true });
  commit('checkout/SET_QUOTE', null, { root: true });
  await dispatch('ui/closeDetails', undefined, { root: true });
  await dispatch('ui/queueNotice', FAILURE_COPY.pay.byCode.OUT_OF_STOCK, { root: true });
  const slug = rootState.checkout.slug;
  if (slug) await dispatch('catalog/fetchProduct', { slug }, { root: true });
  await dispatch('checkout/setQuantity', rootState.checkout.quantity, { root: true });
}

async function handleValidation({ commit, dispatch }: PaymentCtx, error: ApiError): Promise<void> {
  const mapped = mapServerFields(error.fields);
  if (Object.keys(mapped).length === 0) {
    commit('SET_ERROR', FAILURE_COPY.pay.byCode.VALIDATION_ERROR);
    return;
  }
  commit('checkout/SET_SERVER_ERRORS', mapped, { root: true });
  commit('checkout/SET_STEP', 'details', { root: true });
  await dispatch('ui/openDetails', 'delivery', { root: true });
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
