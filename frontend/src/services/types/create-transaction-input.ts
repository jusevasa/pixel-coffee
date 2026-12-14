import type { CardBrand } from '@/domain/card/card.types';

export interface CreateTransactionInput {
  productId: string;
  quantity: number;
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
