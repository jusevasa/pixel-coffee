import { CustomerRecord } from '@/modules/checkout/domain/records/customer.record';
import { DeliveryRecord } from '@/modules/checkout/domain/records/delivery.record';
import { TransactionRecord } from '@/modules/checkout/domain/records/transaction.record';
import { TransactionItemDetails } from '@/modules/checkout/domain/records/transaction-item-details';

export interface TransactionDetails {
  transaction: TransactionRecord;
  customer: CustomerRecord;
  delivery: DeliveryRecord;
  items: TransactionItemDetails[];
}
