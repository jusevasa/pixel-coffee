import { TransactionStatus } from '@/shared/enums/transaction-status.enum';

export interface TransactionPatch {
  status?: TransactionStatus;
  statusMessage?: string | null;
  gatewayTransactionId?: string;
  needsReview?: boolean;
  finalizedAt?: Date | null;
}
