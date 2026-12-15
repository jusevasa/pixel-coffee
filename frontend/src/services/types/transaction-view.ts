import type { CardBrand } from '@/domain/card/card.types';
import type { TransactionStatus } from '@/services/types/transaction-status.types';

export interface TransactionItemView {
  product: {
    id: string;
    slug: string;
    name: string;
    imageUrl: string;
    stock: number;
    editionSize: number;
  };
  quantity: number;
  unitPriceInCents: number;
  subtotalInCents: number;
  assignedCopies: number[];
}

export interface TransactionView {
  id: string;
  reference: string;
  status: TransactionStatus;
  needsReview: boolean;
  items: TransactionItemView[];
  amounts: {
    subtotalInCents: number;
    baseFeeInCents: number;
    deliveryFeeInCents: number;
    totalInCents: number;
    currency: 'COP';
  };
  card: { brand: CardBrand; last4: string; installments: number };
  customer: { maskedEmail: string; fullName: string };
  delivery: {
    cityCode: string;
    cityName: string;
    addressLine: string;
    addressDetail: string | null;
    status: string;
  };
  gatewayTransactionId: string | null;
  reservationExpiresAt: string;
  createdAt: string;
  finalizedAt: string | null;
}
