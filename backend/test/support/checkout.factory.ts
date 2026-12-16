import { randomUUID } from 'node:crypto';
import { CardBrand } from '@/modules/checkout/domain/enums/card-brand.enum';
import { NewDelivery } from '@/modules/checkout/domain/interfaces/new-delivery.interface';
import { NewTransaction } from '@/modules/checkout/domain/interfaces/new-transaction.interface';
import { NewTransactionItem } from '@/modules/checkout/domain/interfaces/new-transaction-item.interface';
import { CityCode } from '@/shared/enums/city-code.enum';

export type NewTransactionOverrides = Partial<NewTransaction> & { quantity?: number };

const BASE_FEE_IN_CENTS = 300000;
const DELIVERY_FEE_IN_CENTS = 800000;

export function totalFor(quantity = 2, unitPriceInCents = 9000000): number {
  return quantity * unitPriceInCents + BASE_FEE_IN_CENTS + DELIVERY_FEE_IN_CENTS;
}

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
  const items = rest.items ?? [buildNewTransactionItem(productId, { quantity })];
  const subtotalInCents = items.reduce((sum, item) => sum + item.subtotalInCents, 0);
  return {
    id: randomUUID(),
    reference: `PXL-${randomUUID().slice(0, 8)}`,
    idempotencyKey: randomUUID(),
    requestFingerprint: 'a'.repeat(64),
    customerId,
    items,
    amounts: {
      subtotalInCents,
      baseFeeInCents: BASE_FEE_IN_CENTS,
      deliveryFeeInCents: DELIVERY_FEE_IN_CENTS,
      totalInCents: subtotalInCents + BASE_FEE_IN_CENTS + DELIVERY_FEE_IN_CENTS,
    },
    cardBrand: CardBrand.Visa,
    cardLast4: '4242',
    installments: 3,
    paymentProvider: 'acquirer',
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
    cityCode: CityCode.Bog,
    addressLine: 'Calle 1 # 2-3',
    addressDetail: 'Apto 401',
    feeInCents: 800000,
  };
}
