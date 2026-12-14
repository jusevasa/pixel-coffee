import type { PersistedState } from '@/store/types/persisted-state';
import type { RootState } from '@/store/types/root-state';

export function persistedSnapshot(state: RootState, now: Date): PersistedState {
  const { checkout, payment } = state;
  return {
    version: 1,
    savedAt: now.toISOString(),
    checkout: {
      productId: checkout.productId,
      slug: checkout.slug,
      quantity: checkout.quantity,
      step: checkout.step,
      delivery: { ...checkout.delivery },
      cardMeta: checkout.cardMeta ? { ...checkout.cardMeta } : null,
    },
    payment: {
      cardToken: payment.cardToken,
      idempotencyKey: payment.idempotencyKey,
      transactionId: payment.transactionId,
      reference: payment.reference,
      status: payment.status,
      payAttempted: payment.payAttempted,
    },
  };
}
