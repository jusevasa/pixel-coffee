import { NewTransaction } from '@/modules/checkout/domain/records/new-transaction';
import { TransactionRecord } from '@/modules/checkout/domain/records/transaction.record';
import { TransactionDetails } from '@/modules/checkout/domain/records/transaction-details';
import { TransactionPatch } from '@/modules/checkout/domain/records/transaction-patch';
import { TransactionStatus } from '@/modules/checkout/domain/transaction-status.types';

export interface TransactionRepository {
  findDetails(id: string): Promise<TransactionDetails | null>;
  findByIdempotencyKey(key: string): Promise<TransactionRecord | null>;
  findByReference(reference: string): Promise<TransactionRecord | null>;
  listPendingCreatedBefore(cutoff: Date, limit: number): Promise<TransactionRecord[]>;
  lock(id: string): Promise<TransactionRecord | null>;
  nextReferenceNumber(): Promise<number>;
  insert(transaction: NewTransaction): Promise<void>;
  update(
    id: string,
    from: readonly TransactionStatus[],
    patch: TransactionPatch,
    now: Date,
  ): Promise<TransactionRecord | null>;
}

export const TRANSACTION_REPOSITORY = Symbol('TRANSACTION_REPOSITORY');
