import type { RouteLocationRaw } from 'vue-router';
import { isFinalStatus } from '@/domain/order/order-status';
import type { RootState } from '@/store/types/root-state';

export function orderInProgress(state: RootState): RouteLocationRaw | null {
  const { transactionId, status } = state.payment;
  if (!transactionId || isFinalStatus(status)) return null;
  return { name: 'order', params: { id: transactionId } };
}
