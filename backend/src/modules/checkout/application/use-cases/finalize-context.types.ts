import { CheckoutRepositories } from '@/modules/checkout/application/ports/out/unit-of-work.port';
import { TransactionRecord } from '@/modules/checkout/domain/interfaces/transaction.interface';

export interface FinalizeContext {
  repos: CheckoutRepositories;
  current: TransactionRecord;
  now: Date;
}
