import { CardBrand } from '@/modules/checkout/domain/card-brand.types';
import { OrderAmounts } from '@/modules/checkout/domain/order-amounts.types';

export interface NewTransaction {
  id: string;
  reference: string;
  idempotencyKey: string;
  requestFingerprint: string;
  customerId: string;
  productId: string;
  quantity: number;
  amounts: OrderAmounts;
  cardBrand: CardBrand;
  cardLast4: string;
  installments: number;
  reservationExpiresAt: Date;
  createdAt: Date;
}
