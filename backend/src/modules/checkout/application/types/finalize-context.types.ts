import { CheckoutRepositories } from '@/modules/checkout/application/interfaces/checkout-repositories.interface';
import { TransactionRecord } from '@/modules/checkout/domain/interfaces/transaction.interface';

export interface FinalizeContext {
  repos: CheckoutRepositories;
  current: TransactionRecord;
  now: Date;
}
