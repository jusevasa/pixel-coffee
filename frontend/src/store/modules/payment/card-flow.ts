import { parseExpiry } from '@/domain/card/card-expiry';
import { detectBrand, normalizeCardNumber } from '@/domain/card/card-number';
import { describeFailure } from '@/services/errors/describe-failure';
import type { CardMeta } from '@/store/modules/checkout/state';
import type { PaymentCtx } from '@/store/modules/payment/payment.types';
import { purchaseBusy } from '@/store/resume/purchase-busy';
import type { RootState } from '@/store/types/root-state';
import type { StoreDeps } from '@/store/types/store-deps';

function prepareCard(rootState: RootState) {
  const card = rootState.checkout.card;
  const digits = normalizeCardNumber(card.number);
  const expiry = parseExpiry(card.expiry);
  const brand = detectBrand(digits);
  if (!expiry || !brand) return null;
  return {
    brand,
    installments: card.installments,
    input: {
      number: digits,
      cvc: card.cvc,
      expMonth: expiry.month,
      expYear: expiry.year % 100,
      holder: card.holder.trim(),
    },
  };
}

async function storeToken(
  { commit, dispatch }: PaymentCtx,
  token: string,
  meta: CardMeta,
): Promise<void> {
  commit('SET_CARD_TOKEN', token);
  commit('checkout/SET_CARD_META', meta, { root: true });
  commit('SET_IDEMPOTENCY_KEY', null);
  await dispatch('checkout/card/clear', undefined, { root: true });
}

export async function tokenizeCard(ctx: PaymentCtx, deps: StoreDeps): Promise<boolean> {
  const { state, commit, dispatch, rootGetters, rootState } = ctx;
  if (state.payAttempted) return false;
  if (!rootGetters['checkout/card/hasSecrets'] && state.cardToken) return true;
  const valid = await dispatch('checkout/card/submit', undefined, { root: true });
  const prepared = valid ? prepareCard(rootState) : null;
  if (!prepared) return false;
  commit('SET_BUSY', 'tokenizing');
  commit('SET_ERROR', null);
  try {
    const result = await deps.tokenizer.tokenize(prepared.input);
    const meta = {
      brand: prepared.brand,
      last4: result.lastFour,
      installments: prepared.installments,
    };
    await storeToken(ctx, result.token, meta);
    return true;
  } catch (error) {
    commit('SET_ERROR', describeFailure('tokenize', error));
    return false;
  } finally {
    commit('SET_BUSY', null);
  }
}

export async function discardCard({ state, commit, dispatch }: PaymentCtx): Promise<boolean> {
  if (state.payAttempted) return false;
  commit('SET_CARD_TOKEN', null);
  commit('SET_IDEMPOTENCY_KEY', null);
  commit('checkout/SET_CARD_META', null, { root: true });
  await dispatch('checkout/card/clear', undefined, { root: true });
  return true;
}

export async function retryWithNewCard({
  state,
  rootState,
  commit,
  dispatch,
}: PaymentCtx): Promise<boolean> {
  if (purchaseBusy(rootState)) return false;
  const { acceptance, providerName } = state;
  await dispatch('stopPolling');
  commit('RESET');
  commit('SET_ACCEPTANCE', acceptance);
  commit('SET_PROVIDER_NAME', providerName);
  commit('checkout/REOPEN_CARD', undefined, { root: true });
  commit('checkout/card/RESET', undefined, { root: true });
  return true;
}
