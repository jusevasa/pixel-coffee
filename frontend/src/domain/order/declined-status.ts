import { DECLINED_REASON } from '@/domain/order/order-view.map';
import type { TransactionStatus } from '@/services/types/transaction-status.types';

export type DeclinedStatus = keyof typeof DECLINED_REASON;

function isDeclined(status: TransactionStatus): status is DeclinedStatus {
  return Object.hasOwn(DECLINED_REASON, status);
}

export function declinedStatusOf(status: TransactionStatus | null): DeclinedStatus | null {
  return status !== null && isDeclined(status) ? status : null;
}
