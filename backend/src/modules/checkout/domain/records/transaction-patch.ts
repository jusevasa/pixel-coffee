import { TransactionStatus } from '@/modules/checkout/domain/transaction-status.types';

export interface TransactionPatch {
  status?: TransactionStatus;
  statusMessage?: string | null;
  wompiTransactionId?: string;
  needsReview?: boolean;
  finalizedAt?: Date | null;
}
