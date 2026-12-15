import { STATUS_VIEW } from '@/domain/order/order-view.map';
import type { OrderViewKind } from '@/domain/order/order-view.types';
import type { TransactionStatus } from '@/services/types/transaction-status.types';
import type { PaymentPolling } from '@/store/modules/payment/state';

export function orderView(input: {
  polling: PaymentPolling;
  status: TransactionStatus | null;
}): OrderViewKind {
  if (input.polling === 'notFound') return 'notFound';
  if (input.polling === 'error') return 'network';
  if (!input.status) return 'loading';
  const view = STATUS_VIEW[input.status];
  if (view === 'pending' && input.polling === 'timeout') return 'timeout';
  return view;
}
