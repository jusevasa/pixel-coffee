import { CustomerRecord } from '@/modules/checkout/domain/interfaces/customer.interface';
import { DeliveryRecord } from '@/modules/checkout/domain/interfaces/delivery.interface';
import { TransactionRecord } from '@/modules/checkout/domain/interfaces/transaction.interface';
import { TransactionItemDetails } from '@/modules/checkout/domain/interfaces/transaction-item-details.interface';

export interface TransactionDetails {
  transaction: TransactionRecord;
  customer: CustomerRecord;
  delivery: DeliveryRecord;
  items: TransactionItemDetails[];
}
