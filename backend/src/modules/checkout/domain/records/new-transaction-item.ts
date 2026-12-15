import { PricedItem } from '@/modules/checkout/domain/records/priced-item';

export interface NewTransactionItem extends PricedItem {
  id: string;
}
