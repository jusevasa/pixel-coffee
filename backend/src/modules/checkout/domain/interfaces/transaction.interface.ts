import { NewTransaction } from '@/modules/checkout/domain/interfaces/new-transaction.interface';
import { TransactionStatus } from '@/shared/enums/transaction-status.enum';

export interface TransactionRecord extends Omit<NewTransaction, 'createdAt' | 'items'> {
  status: TransactionStatus;
  statusMessage: string | null;
  gatewayTransactionId: string | null;
  needsReview: boolean;
  createdAt: Date;
  updatedAt: Date;
  finalizedAt: Date | null;
}
