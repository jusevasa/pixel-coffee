import { OrderAmounts } from '@/modules/checkout/domain/interfaces/order-amounts.interface';
import { PricedItem } from '@/modules/checkout/domain/interfaces/priced-item.interface';

export interface PricedOrder {
  items: PricedItem[];
  amounts: OrderAmounts;
}
