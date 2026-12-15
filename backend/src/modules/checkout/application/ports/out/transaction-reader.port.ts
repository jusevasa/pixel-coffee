import { TransactionRecord } from '@/modules/checkout/domain/records/transaction.record';
import { TransactionDetails } from '@/modules/checkout/domain/records/transaction-details';
import { TransactionItemRecord } from '@/modules/checkout/domain/records/transaction-item.record';

export interface TransactionReader {
  findDetails(id: string): Promise<TransactionDetails | null>;
  findItems(transactionId: string): Promise<TransactionItemRecord[]>;
  findByIdempotencyKey(key: string): Promise<TransactionRecord | null>;
  findByReference(reference: string): Promise<TransactionRecord | null>;
  listPendingCreatedBefore(cutoff: Date, limit: number): Promise<TransactionRecord[]>;
}

export const TRANSACTION_READER = Symbol('TRANSACTION_READER');
