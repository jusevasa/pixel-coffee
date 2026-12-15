import { QuotedItem } from '@/modules/checkout/application/ports/in/quoted-item';
import { City } from '@/modules/checkout/domain/city.types';
import { OrderAmounts } from '@/modules/checkout/domain/order-amounts.types';

export interface Quote extends OrderAmounts {
  items: QuotedItem[];
  city: City;
  currency: 'COP';
}
