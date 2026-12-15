import { randomUUID } from 'node:crypto';
import { NewDelivery } from '@/modules/checkout/domain/records/new-delivery';
import { NewTransaction } from '@/modules/checkout/domain/records/new-transaction';
import { NewTransactionItem } from '@/modules/checkout/domain/records/new-transaction-item';

type NewTransactionOverrides = Partial<NewTransaction> & { quantity?: number };

export function buildNewTransactionItem(
  productId: string,
  overrides: Partial<NewTransactionItem> = {},
): NewTransactionItem {
  const quantity = overrides.quantity ?? 2;
  const unitPriceInCents = overrides.unitPriceInCents ?? 9000000;
  return {
    id: randomUUID(),
    productId,
    quantity,
    unitPriceInCents,
    subtotalInCents: quantity * unitPriceInCents,
    ...overrides,
  };
}

export function buildNewTransaction(
  customerId: string,
  productId: string,
  overrides: NewTransactionOverrides = {},
): NewTransaction {
  const { quantity = 2, ...rest } = overrides;
  return {
    id: randomUUID(),
    reference: `PXL-${randomUUID().slice(0, 8)}`,
    idempotencyKey: randomUUID(),
    requestFingerprint: 'a'.repeat(64),
    customerId,
    items: [buildNewTransactionItem(productId, { quantity })],
    amounts: {
      subtotalInCents: 18000000,
      baseFeeInCents: 300000,
      deliveryFeeInCents: 800000,
      totalInCents: 19100000,
    },
    cardBrand: 'VISA',
    cardLast4: '4242',
    installments: 3,
    paymentProvider: 'wompi',
    reservationExpiresAt: new Date('2026-12-13T10:15:00.000Z'),
    createdAt: new Date('2026-12-13T10:00:00.000Z'),
    ...rest,
  };
}

export function buildNewDelivery(transactionId: string): NewDelivery {
  return {
    id: randomUUID(),
    transactionId,
    recipientName: 'Laura Gómez',
    phone: '3001234567',
    cityCode: 'BOG',
    addressLine: 'Calle 1 # 2-3',
    addressDetail: 'Apto 401',
    feeInCents: 800000,
  };
}
