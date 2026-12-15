import type { RouteLocationRaw } from 'vue-router';
import { orderInProgress } from '@/store/resume/order-in-progress';
import type { RootState } from '@/store/types/root-state';

export function resumeTarget(state: RootState): RouteLocationRaw | null {
  const order = orderInProgress(state);
  if (order) return order;
  return state.payment.payAttempted ? { name: 'pay' } : null;
}
