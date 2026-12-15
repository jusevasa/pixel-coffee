import type { OrderItemInput } from '@/services/types/order-item';

export interface QuoteRequest {
  items: OrderItemInput[];
  cityCode: string;
}

export interface QuoteItem {
  productId: string;
  quantity: number;
  unitPriceInCents: number;
  subtotalInCents: number;
  available: number;
}

export interface Quote {
  items: QuoteItem[];
  cityCode: string;
  cityName: string;
  subtotalInCents: number;
  baseFeeInCents: number;
  deliveryFeeInCents: number;
  totalInCents: number;
  currency: 'COP';
}
