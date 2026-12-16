import { TransactionRecord } from '@/modules/checkout/domain/interfaces/transaction.interface';
import { TransactionDetails } from '@/modules/checkout/domain/interfaces/transaction-details.interface';
import { TransactionItemRecord } from '@/modules/checkout/domain/interfaces/transaction-item.interface';

export abstract class TransactionReader {
  abstract findDetails(id: string): Promise<TransactionDetails | null>;
  abstract findItems(transactionId: string): Promise<TransactionItemRecord[]>;
  abstract findByIdempotencyKey(key: string): Promise<TransactionRecord | null>;
  abstract findByReference(reference: string): Promise<TransactionRecord | null>;
  abstract listPendingCreatedBefore(cutoff: Date, limit: number): Promise<TransactionRecord[]>;
}
