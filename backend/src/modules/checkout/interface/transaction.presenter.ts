import { OrderAmounts } from '../domain/pricing';
import { CITIES, CardBrand, CityCode } from '../domain/values';
import { DeliveryStatus, TransactionStatus } from '../domain/transaction-status';
import { maskEmail } from '../domain/masking';
import { joinUrl } from '../../catalog/interface/product.presenter';
import { Quote } from '../application/quote-transaction.use-case';
import { TransactionDetails } from '../application/checkout-store.port';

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
  amounts: OrderAmounts & { currency: 'COP' };
  card: { brand: CardBrand; last4: string; installments: number };
  customer: { maskedEmail: string; fullName: string };
  delivery: {
    cityCode: CityCode;
    cityName: string;
    addressLine: string;
    addressDetail: string | null;
    status: DeliveryStatus;
  };
  assignedCopies: number[];
  wompiTransactionId: string | null;
  reservationExpiresAt: string;
  createdAt: string;
  finalizedAt: string | null;
}

export interface QuoteView extends OrderAmounts {
  productId: string;
  quantity: number;
  cityCode: CityCode;
  cityName: string;
  currency: 'COP';
  available: number;
}

export function toTransactionView(d: TransactionDetails, mediaBaseUrl: string): TransactionView {
  const { transaction: t, product, customer, delivery } = d;
  const city = CITIES.find((c) => c.code === delivery.cityCode);
  return {
    id: t.id,
    reference: t.reference,
    status: t.status,
    statusMessage: t.statusMessage,
    needsReview: t.needsReview,
    product: {
      id: product.id,
      slug: product.slug,
      name: product.name,
      imageUrl: joinUrl(mediaBaseUrl, product.imagePath),
      stock: product.stock,
      editionSize: product.editionSize,
    },
    quantity: t.quantity,
    amounts: { ...t.amounts, currency: 'COP' },
    card: { brand: t.cardBrand, last4: t.cardLast4, installments: t.installments },
    customer: { maskedEmail: maskEmail(customer.email), fullName: customer.fullName },
    delivery: {
      cityCode: delivery.cityCode,
      cityName: city?.name ?? delivery.cityCode,
      addressLine: delivery.addressLine,
      addressDetail: delivery.addressDetail,
      status: delivery.status,
    },
    assignedCopies: d.assignedCopies,
    wompiTransactionId: t.wompiTransactionId,
    reservationExpiresAt: t.reservationExpiresAt.toISOString(),
    createdAt: t.createdAt.toISOString(),
    finalizedAt: t.finalizedAt ? t.finalizedAt.toISOString() : null,
  };
}

export function toQuoteView(q: Quote): QuoteView {
  return {
    productId: q.productId,
    quantity: q.quantity,
    cityCode: q.city.code,
    cityName: q.city.name,
    unitPriceInCents: q.unitPriceInCents,
    subtotalInCents: q.subtotalInCents,
    baseFeeInCents: q.baseFeeInCents,
    deliveryFeeInCents: q.deliveryFeeInCents,
    totalInCents: q.totalInCents,
    currency: 'COP',
    available: q.available,
  };
}
