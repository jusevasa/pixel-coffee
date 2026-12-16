import { PricedItem } from '@/modules/checkout/domain/interfaces/priced-item.interface';

export interface QuotedItem extends PricedItem {
  available: number;
}
