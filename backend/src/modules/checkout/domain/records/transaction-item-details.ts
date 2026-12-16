import { ProductRecord } from '@/modules/catalog/domain/interfaces/product.interface';
import { TransactionItemRecord } from '@/modules/checkout/domain/records/transaction-item.record';

export interface TransactionItemDetails {
  item: TransactionItemRecord;
  product: ProductRecord;
  assignedCopies: number[];
}
