import type { CardBrand } from '@/domain/card/card.types';
import type { OrderItemInput } from '@/services/types/order-item';

export interface CreateTransactionInput {
  items: OrderItemInput[];
  customer: { email: string; fullName: string; phone: string };
  delivery: { cityCode: string; addressLine: string; addressDetail?: string };
  payment: {
    cardToken: string;
    installments: number;
    brand: CardBrand;
    last4: string;
    acceptanceToken: string;
    personalAuthToken: string;
  };
}
