import type { RouteLocationRaw } from 'vue-router';
import { orderInProgress } from '@/store/resume/order-in-progress';
import type { RootState } from '@/store/types/root-state';

export function payGuard(state: RootState, cartEmpty: boolean): RouteLocationRaw | null {
  const order = orderInProgress(state);
  if (order) return order;
  if (state.payment.payAttempted) return null;
  return cartEmpty ? { name: 'collection' } : null;
}
