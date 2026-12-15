import { OrderAmounts } from '@/modules/checkout/domain/order-amounts.types';
import { PricedItem } from '@/modules/checkout/domain/records/priced-item';

export interface PricedOrder {
  items: PricedItem[];
  amounts: OrderAmounts;
}
