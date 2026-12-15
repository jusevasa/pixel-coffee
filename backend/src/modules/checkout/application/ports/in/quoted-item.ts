import { PricedItem } from '@/modules/checkout/domain/records/priced-item';

export interface QuotedItem extends PricedItem {
  available: number;
}
