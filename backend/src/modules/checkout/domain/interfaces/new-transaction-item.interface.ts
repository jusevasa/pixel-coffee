import { PricedItem } from '@/modules/checkout/domain/interfaces/priced-item.interface';

export interface NewTransactionItem extends PricedItem {
  id: string;
}
