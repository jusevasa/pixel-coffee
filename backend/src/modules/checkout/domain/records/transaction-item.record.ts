import { NewTransactionItem } from '@/modules/checkout/domain/records/new-transaction-item';

export interface TransactionItemRecord extends NewTransactionItem {
  transactionId: string;
}
