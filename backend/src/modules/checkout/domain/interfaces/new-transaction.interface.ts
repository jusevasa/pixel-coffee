import { CardBrand } from '@/modules/checkout/domain/enums/card-brand.enum';
import { NewTransactionItem } from '@/modules/checkout/domain/interfaces/new-transaction-item.interface';
import { OrderAmounts } from '@/modules/checkout/domain/interfaces/order-amounts.interface';

export interface NewTransaction {
  id: string;
  reference: string;
  idempotencyKey: string;
  requestFingerprint: string;
  customerId: string;
  items: NewTransactionItem[];
  amounts: OrderAmounts;
  cardBrand: CardBrand;
  cardLast4: string;
  installments: number;
  paymentProvider: string;
  reservationExpiresAt: Date;
  createdAt: Date;
}
