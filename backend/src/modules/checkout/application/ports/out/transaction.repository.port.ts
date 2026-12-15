import { TransactionReader } from '@/modules/checkout/application/ports/out/transaction-reader.port';
import { NewTransaction } from '@/modules/checkout/domain/records/new-transaction';
import { TransactionRecord } from '@/modules/checkout/domain/records/transaction.record';
import { TransactionPatch } from '@/modules/checkout/domain/records/transaction-patch';
import { TransactionStatus } from '@/modules/checkout/domain/transaction-status.types';

export interface TransactionRepository extends TransactionReader {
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
