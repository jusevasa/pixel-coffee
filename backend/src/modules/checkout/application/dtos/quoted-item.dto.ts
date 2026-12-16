import { PricedItem } from '@/modules/checkout/domain/interfaces/priced-item.interface';

export interface QuotedItemDto extends PricedItem {
  available: number;
}
