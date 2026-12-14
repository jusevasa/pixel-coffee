import type { TransactionView } from '@/services/types/transaction-view';

export function aTransactionView(overrides: Partial<TransactionView> = {}): TransactionView {
  return {
    id: 't1',
    reference: 'PC-0001',
    status: 'PENDING',
    statusMessage: null,
    needsReview: false,
    product: {
      id: 'p1',
      slug: 'aurora',
      name: 'Aurora',
      imageUrl: '/media/products/aurora.v1.webp',
      stock: 4,
      editionSize: 10,
    },
    quantity: 1,
    amounts: {
      unitPriceInCents: 9000000,
      subtotalInCents: 9000000,
      baseFeeInCents: 500000,
      deliveryFeeInCents: 1000000,
      totalInCents: 10500000,
      currency: 'COP',
    },
    card: { brand: 'VISA', last4: '4242', installments: 1 },
    customer: { maskedEmail: 'a***@example.com', fullName: 'Ana Pérez' },
    delivery: {
      cityCode: 'BOG',
      cityName: 'Bogotá',
      addressLine: 'Calle 1 # 2-3',
      addressDetail: null,
      status: 'PENDING',
    },
    assignedCopies: [],
    gatewayTransactionId: null,
    reservationExpiresAt: '2026-12-14T12:15:00Z',
    createdAt: '2026-12-14T12:00:00Z',
    finalizedAt: null,
    ...overrides,
  };
}
