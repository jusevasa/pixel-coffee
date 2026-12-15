import type { TransactionStatus } from '@/services/types/transaction-status.types';

export interface PaymentGuard {
  payAttempted: boolean;
  idempotencyKey: string | null;
  transactionId: string | null;
  status: TransactionStatus | null;
}
