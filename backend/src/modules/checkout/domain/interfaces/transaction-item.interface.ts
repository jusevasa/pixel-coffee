import { NewTransactionItem } from '@/modules/checkout/domain/interfaces/new-transaction-item.interface';

export interface TransactionItemRecord extends NewTransactionItem {
  transactionId: string;
}
