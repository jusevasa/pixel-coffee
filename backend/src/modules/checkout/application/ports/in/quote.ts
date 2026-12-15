import { City } from '@/modules/checkout/domain/city.types';
import { OrderAmounts } from '@/modules/checkout/domain/order-amounts.types';
import { PricedItem } from '@/modules/checkout/domain/records/priced-item';

export interface Quote extends OrderAmounts {
  items: PricedItem[];
  city: City;
  currency: 'COP';
  available: number;
}
