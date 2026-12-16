import { OrderItem } from '@/modules/checkout/domain/interfaces/order-item.interface';

export interface QuoteTransactionQuery {
  items: OrderItem[];
  cityCode: string;
}
