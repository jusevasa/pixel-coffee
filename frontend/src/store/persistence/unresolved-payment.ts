import { isFinalStatus } from '@/domain/order/order-status';
import type { PersistedState, RestoredState } from '@/store/types/persisted-state';

type Checkout = PersistedState['checkout'];
type Payment = PersistedState['payment'];

function orderInProgress({ transactionId, status }: Payment): Partial<Payment> {
  if (transactionId === null || isFinalStatus(status)) return {};
  return { transactionId, status };
}

export function unresolvedPayment(checkout: Checkout, payment: Payment): RestoredState | null {
  const order = orderInProgress(payment);
  if (payment.payAttempted) {
    return {
      checkout: { delivery: checkout.delivery, cardMeta: checkout.cardMeta },
      payment: {
        ...order,
        payAttempted: true,
        idempotencyKey: payment.idempotencyKey,
        cardToken: payment.cardToken,
      },
    };
  }
  return 'transactionId' in order ? { checkout: {}, payment: order } : null;
}
