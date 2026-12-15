import type { CheckoutCtx } from '@/store/modules/checkout/checkout.types';
import type { PayStep } from '@/store/types/pay-step';

function editDelivery({ commit, rootState }: CheckoutCtx): Promise<boolean> {
  if (rootState.payment.payAttempted) return Promise.resolve(false);
  commit('SET_COMPLETED', { delivery: false });
  commit('SET_STEP', 'delivery');
  return Promise.resolve(true);
}

async function editCard({ getters, commit, dispatch }: CheckoutCtx): Promise<boolean> {
  if (!getters.canOpen('card')) return false;
  const discarded: boolean = await dispatch('payment/discardCard', undefined, { root: true });
  if (!discarded) return false;
  commit('SET_COMPLETED', { card: false });
  commit('SET_STEP', 'card');
  return true;
}

function editReview({ dispatch }: CheckoutCtx): Promise<boolean> {
  return dispatch('openStep', 'review');
}

export const EDIT_STEP: Readonly<Record<PayStep, (ctx: CheckoutCtx) => Promise<boolean>>> = {
  delivery: editDelivery,
  card: editCard,
  review: editReview,
};
