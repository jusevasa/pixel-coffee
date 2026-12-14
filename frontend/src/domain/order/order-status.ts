import { FINAL_STATUSES } from '@/domain/order/order-status.constants';

export function isFinalStatus(status: string | null): boolean {
  return status !== null && (FINAL_STATUSES as readonly string[]).includes(status);
}
