import { CheckoutRepositories } from '@/modules/checkout/application/ports/out/unit-of-work.port';
import { TransactionRecord } from '@/modules/checkout/domain/records/transaction.record';

export interface FinalizeContext {
  repos: CheckoutRepositories;
  current: TransactionRecord;
  now: Date;
}
