import { orderInProgress } from '@/store/resume/order-in-progress';
import type { RootState } from '@/store/types/root-state';

export function purchaseBusy(state: RootState): boolean {
  return state.payment.payAttempted || orderInProgress(state) !== null;
}
