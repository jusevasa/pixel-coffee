import { ProductRecord } from '@/modules/catalog/domain/interfaces/product.interface';
import { TransactionItemRecord } from '@/modules/checkout/domain/interfaces/transaction-item.interface';

export interface TransactionItemDetails {
  item: TransactionItemRecord;
  product: ProductRecord;
  assignedCopies: number[];
}
