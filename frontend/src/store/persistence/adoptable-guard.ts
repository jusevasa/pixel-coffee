import { isFinalStatus } from '@/domain/order/order-status';
import type { PaymentGuard } from '@/store/types/payment-guard';
import type { PersistedState } from '@/store/types/persisted-state';

function orderInProgress({ transactionId, status }: PaymentGuard): boolean {
  return transactionId !== null && !isFinalStatus(status);
}

function holdsGuard(guard: PaymentGuard): boolean {
  return guard.payAttempted || orderInProgress(guard);
}

function guardOf(payment: Partial<PersistedState['payment']>): PaymentGuard {
  return {
    payAttempted: payment.payAttempted ?? false,
    idempotencyKey: payment.idempotencyKey ?? null,
    transactionId: payment.transactionId ?? null,
    status: payment.status ?? null,
  };
}

export function adoptableGuard(
  ours: PaymentGuard,
  payment: Partial<PersistedState['payment']>,
): PaymentGuard | null {
  const theirs = guardOf(payment);
  if (ours.payAttempted && theirs.idempotencyKey !== ours.idempotencyKey) return null;
  const sameOrder = orderInProgress(ours) && ours.transactionId === theirs.transactionId;
  return holdsGuard(theirs) || sameOrder ? theirs : null;
}
