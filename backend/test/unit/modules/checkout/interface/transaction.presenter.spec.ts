import { buildNewDelivery, buildNewTransaction } from '@test/support/checkout.factory';
import { buildProduct } from '@test/support/product.factory';
import { TransactionDetails } from '@/modules/checkout/domain/records/transaction-details';
import { toTransactionView } from '@/modules/checkout/interface/transaction.presenter';

function details(): TransactionDetails {
  const product = buildProduct({
    slug: 'tinto-espacial',
    imagePath: 'products/tinto-espacial.v1.webp',
    stock: 6,
  });
  const created = buildNewTransaction('customer-1', product.id, { reference: 'PC-000001-3F9A1C' });
  const delivery = buildNewDelivery(created.id);
  return {
    transaction: {
      ...created,
      status: 'APPROVED',
      statusMessage: null,
      wompiTransactionId: 'wompi-1',
      needsReview: false,
      updatedAt: created.createdAt,
      finalizedAt: new Date('2026-12-13T10:05:00.000Z'),
    },
    product,
    customer: {
      id: 'customer-1',
      email: 'laura@correo.com',
      fullName: 'Laura Gómez',
      phone: '3001234567',
    },
    delivery: { ...delivery, status: 'ASSIGNED', cancelReason: null },
    assignedCopies: [4, 5],
  };
}

describe('toTransactionView', () => {
  it('presenter masks the email and builds the image url', () => {
    const view = toTransactionView(details(), '/media');
    expect(view.customer).toEqual({ maskedEmail: 'l***@correo.com', fullName: 'Laura Gómez' });
    expect(view.product.imageUrl).toBe('/media/products/tinto-espacial.v1.webp');
    expect(JSON.stringify(view)).not.toContain('laura@correo.com');
    expect(JSON.stringify(view)).not.toContain('3001234567');
  });

  it('presenter exposes amounts, delivery city and iso dates', () => {
    const view = toTransactionView(details(), '/media');
    expect(view.amounts).toEqual({
      unitPriceInCents: 9000000,
      subtotalInCents: 18000000,
      baseFeeInCents: 300000,
      deliveryFeeInCents: 800000,
      totalInCents: 19100000,
      currency: 'COP',
    });
    expect(view.delivery).toEqual({
      cityCode: 'BOG',
      cityName: 'Bogotá',
      addressLine: 'Calle 1 # 2-3',
      addressDetail: 'Apto 401',
      status: 'ASSIGNED',
    });
    expect(view.assignedCopies).toEqual([4, 5]);
    expect(view.card).toEqual({ brand: 'VISA', last4: '4242', installments: 3 });
    expect(view.finalizedAt).toBe('2026-12-13T10:05:00.000Z');
    expect(view.reservationExpiresAt).toBe('2026-12-13T10:15:00.000Z');
  });
});
