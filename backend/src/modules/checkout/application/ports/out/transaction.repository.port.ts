import { TransactionReader } from '@/modules/checkout/application/ports/out/transaction-reader.port';
import { NewTransaction } from '@/modules/checkout/domain/interfaces/new-transaction.interface';
import { TransactionRecord } from '@/modules/checkout/domain/interfaces/transaction.interface';
import { TransactionPatch } from '@/modules/checkout/domain/interfaces/transaction-patch.interface';
import { TransactionStatus } from '@/shared/enums/transaction-status.enum';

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
