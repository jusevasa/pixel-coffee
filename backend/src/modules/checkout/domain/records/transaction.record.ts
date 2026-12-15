import { NewTransaction } from '@/modules/checkout/domain/records/new-transaction';
import { TransactionStatus } from '@/modules/checkout/domain/transaction-status.types';

export interface TransactionRecord extends Omit<NewTransaction, 'createdAt' | 'items'> {
  status: TransactionStatus;
  statusMessage: string | null;
  gatewayTransactionId: string | null;
  needsReview: boolean;
  createdAt: Date;
  updatedAt: Date;
  finalizedAt: Date | null;
}
