import { City } from '@/modules/checkout/domain/city.types';
import { OrderAmounts } from '@/modules/checkout/domain/order-amounts.types';

export interface Quote extends OrderAmounts {
  productId: string;
  quantity: number;
  city: City;
  currency: 'COP';
  available: number;
}
