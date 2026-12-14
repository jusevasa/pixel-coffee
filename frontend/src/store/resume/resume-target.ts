import type { RouteLocationRaw } from 'vue-router';
import { isFinalStatus } from '@/domain/order/order-status';
import type { RootState } from '@/store/types/root-state';

export function resumeTarget(state: RootState): RouteLocationRaw | null {
  const { transactionId, status } = state.payment;
  if (transactionId && !isFinalStatus(status)) {
    return { name: 'order', params: { id: transactionId } };
  }
  const { slug, step } = state.checkout;
  if (slug && (step === 'details' || step === 'summary')) {
    return { name: 'product', params: { slug } };
  }
  return null;
}
