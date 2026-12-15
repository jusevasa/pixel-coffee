import { TransactionRecord } from '@/modules/checkout/domain/records/transaction.record';
import { TransactionDetails } from '@/modules/checkout/domain/records/transaction-details';

export interface TransactionReader {
  findDetails(id: string): Promise<TransactionDetails | null>;
  findByIdempotencyKey(key: string): Promise<TransactionRecord | null>;
  findByReference(reference: string): Promise<TransactionRecord | null>;
  listPendingCreatedBefore(cutoff: Date, limit: number): Promise<TransactionRecord[]>;
}

export const TRANSACTION_READER = Symbol('TRANSACTION_READER');
