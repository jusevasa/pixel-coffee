import { TransactionStatus } from '@/shared/types/transaction-status.types';

export interface TransactionPatch {
  status?: TransactionStatus;
  statusMessage?: string | null;
  gatewayTransactionId?: string;
  needsReview?: boolean;
  finalizedAt?: Date | null;
}
