import { OrderItem } from '@/modules/checkout/domain/interfaces/order-item.interface';

export interface QuoteInput {
  items: OrderItem[];
  cityCode: string;
}
