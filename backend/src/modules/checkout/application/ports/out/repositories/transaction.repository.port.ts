import { TransactionReader } from '@/modules/checkout/application/ports/out/readers/transaction.reader.port';
import { NewTransaction } from '@/modules/checkout/domain/interfaces/new-transaction.interface';
import { TransactionRecord } from '@/modules/checkout/domain/interfaces/transaction.interface';
import { TransactionPatch } from '@/modules/checkout/domain/interfaces/transaction-patch.interface';
import { TransactionStatus } from '@/shared/enums/transaction-status.enum';

export abstract class TransactionRepository extends TransactionReader {
  abstract lock(id: string): Promise<TransactionRecord | null>;
  abstract nextReferenceNumber(): Promise<number>;
  abstract insert(transaction: NewTransaction): Promise<void>;
  abstract update(
    id: string,
    from: readonly TransactionStatus[],
    patch: TransactionPatch,
    now: Date,
  ): Promise<TransactionRecord | null>;
}
