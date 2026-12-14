import type { CardBrand } from '@/domain/card';

export type TransactionStatus =
  'PENDING' | 'APPROVED' | 'DECLINED' | 'VOIDED' | 'ERROR' | 'EXPIRED';

export interface Product {
  id: string;
  slug: string;
  name: string;
  description: string;
  imageUrl: string;
  priceInCents: number;
  editionSize: number;
  stock: number;
}

export interface City {
  code: string;
  name: string;
  deliveryFeeInCents: number;
}

export interface DeliveryOptions {
  baseFeeInCents: number;
  cities: City[];
}

export interface AcceptanceTokens {
  acceptanceToken: string;
  acceptancePermalink: string;
  personalAuthToken: string;
  personalAuthPermalink: string;
}

export interface PaymentConfig {
  provider: string;
  displayName: string;
  client: Record<string, string>;
}

export interface QuoteRequest {
  productId: string;
  quantity: number;
  cityCode: string;
}

export interface Quote {
  productId: string;
  quantity: number;
  cityCode: string;
  cityName: string;
  unitPriceInCents: number;
  subtotalInCents: number;
  baseFeeInCents: number;
  deliveryFeeInCents: number;
  totalInCents: number;
  currency: 'COP';
  available: number;
}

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

export interface TransactionView {
  id: string;
  reference: string;
  status: TransactionStatus;
  statusMessage: string | null;
  needsReview: boolean;
  product: {
    id: string;
    slug: string;
    name: string;
    imageUrl: string;
    stock: number;
    editionSize: number;
  };
  quantity: number;
  amounts: {
    unitPriceInCents: number;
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
  assignedCopies: number[];
  gatewayTransactionId: string | null;
  reservationExpiresAt: string;
  createdAt: string;
  finalizedAt: string | null;
}

export interface CardToken {
  token: string;
  brand: string;
  lastFour: string;
}
