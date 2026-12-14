import { ProductRecord } from '@/modules/catalog/domain/product';
import { CustomerRecord } from '@/modules/checkout/domain/records/customer.record';
import { DeliveryRecord } from '@/modules/checkout/domain/records/delivery.record';
import { TransactionRecord } from '@/modules/checkout/domain/records/transaction.record';

export interface TransactionDetails {
  transaction: TransactionRecord;
  product: ProductRecord;
  customer: CustomerRecord;
  delivery: DeliveryRecord;
  assignedCopies: number[];
}
