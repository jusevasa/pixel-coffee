import { QuotedItem } from '@/modules/checkout/application/ports/in/quoted-item';
import { OrderAmounts } from '@/modules/checkout/domain/interfaces/order-amounts.interface';
import { City } from '@/shared/interfaces/city.interface';

export interface Quote extends OrderAmounts {
  items: QuotedItem[];
  city: City;
  currency: 'COP';
}
