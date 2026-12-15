import { OrderItem } from '@/modules/checkout/domain/records/order-item';

export interface QuoteInput {
  items: OrderItem[];
  cityCode: string;
}
