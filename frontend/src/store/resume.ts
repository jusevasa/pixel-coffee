import type { RouteLocationRaw, RouteRecordNameGeneric } from 'vue-router';
import { isFinalStatus } from '@/domain/order';
import type { RootState } from './types';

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

export function bootTarget(
  state: RootState,
  bootRoute: RouteRecordNameGeneric | null,
): RouteLocationRaw | null {
  return bootRoute === 'collection' ? resumeTarget(state) : null;
}
