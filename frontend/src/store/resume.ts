import type { RouteLocationRaw } from 'vue-router';
import type { RootState } from './types';

export function resumeTarget(state: RootState): RouteLocationRaw | null {
  if (state.payment.transactionId) {
    return { name: 'order', params: { id: state.payment.transactionId } };
  }
  const { slug, step } = state.checkout;
  if (slug && (step === 'details' || step === 'summary')) {
    return { name: 'product', params: { slug } };
  }
  return null;
}
