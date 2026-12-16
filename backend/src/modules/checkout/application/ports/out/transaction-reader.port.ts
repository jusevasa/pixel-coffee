import { TransactionRecord } from '@/modules/checkout/domain/interfaces/transaction.interface';
import { TransactionDetails } from '@/modules/checkout/domain/interfaces/transaction-details.interface';
import { TransactionItemRecord } from '@/modules/checkout/domain/interfaces/transaction-item.interface';

export interface TransactionReader {
  findDetails(id: string): Promise<TransactionDetails | null>;
  findItems(transactionId: string): Promise<TransactionItemRecord[]>;
  findByIdempotencyKey(key: string): Promise<TransactionRecord | null>;
  findByReference(reference: string): Promise<TransactionRecord | null>;
  listPendingCreatedBefore(cutoff: Date, limit: number): Promise<TransactionRecord[]>;
}

export const TRANSACTION_READER = Symbol('TRANSACTION_READER');
