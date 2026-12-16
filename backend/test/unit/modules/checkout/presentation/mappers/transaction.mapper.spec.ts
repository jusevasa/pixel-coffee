import { buildNewDelivery, buildNewTransaction } from '@test/support/checkout.factory';
import { buildProduct } from '@test/support/product.factory';
import { AppConfig } from '@/config/app-config';
import { DeliveryStatus } from '@/modules/checkout/domain/enums/delivery-status.enum';
import { TransactionDetails } from '@/modules/checkout/domain/interfaces/transaction-details.interface';
import { TransactionMapper } from '@/modules/checkout/presentation/mappers/transaction.mapper';
import { TransactionStatus } from '@/shared/enums/transaction-status.enum';

function details(): TransactionDetails {
  const product = buildProduct({
    slug: 'tinto-espacial',
    imagePath: 'products/tinto-espacial.v1.webp',
    stock: 6,
  });
  const created = buildNewTransaction('customer-1', product.id, { reference: 'PC-000001-3F9A1C' });
  const { items, ...stored } = created;
  const delivery = buildNewDelivery(created.id);
  return {
    transaction: {
      ...stored,
      status: TransactionStatus.Approved,
      statusMessage: null,
      gatewayTransactionId: 'gw-1',
      needsReview: false,
      updatedAt: created.createdAt,
      finalizedAt: new Date('2026-12-13T10:05:00.000Z'),
    },
    customer: {
      id: 'customer-1',
      email: 'laura@correo.com',
      fullName: 'Laura Gómez',
      phone: '3001234567',
    },
    delivery: { ...delivery, status: DeliveryStatus.Assigned, cancelReason: null },
    items: [
      {
        item: { ...items[0], transactionId: created.id },
        product,
        assignedCopies: [4, 5],
      },
    ],
  };
}

describe('TransactionMapper', () => {
  const mapper = new TransactionMapper({ mediaBaseUrl: '/media' } as AppConfig);

  it('masks the email and builds the image url', () => {
    const view = mapper.toResponse(details());
    expect(view.customer).toEqual({ maskedEmail: 'l***@correo.com', fullName: 'Laura Gómez' });
    expect(view.items[0].product.imageUrl).toBe('/media/products/tinto-espacial.v1.webp');
    expect(JSON.stringify(view)).not.toContain('laura@correo.com');
    expect(JSON.stringify(view)).not.toContain('3001234567');
  });

  it('exposes amounts, delivery city and iso dates', () => {
    const view = mapper.toResponse(details());
    expect(view.amounts).toEqual({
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
    expect(view.items[0].assignedCopies).toEqual([4, 5]);
    expect(view.card).toEqual({ brand: 'VISA', last4: '4242', installments: 3 });
    expect(view.finalizedAt).toBe('2026-12-13T10:05:00.000Z');
    expect(view.reservationExpiresAt).toBe('2026-12-13T10:15:00.000Z');
  });

  it('lists one entry per item with its product, price and copies', () => {
    const base = details();
    const other = buildProduct({ slug: 'moka-cohete', imagePath: 'products/moka-cohete.v1.webp' });
    const view = mapper.toResponse({
      ...base,
      items: [
        ...base.items,
        {
          item: { ...base.items[0].item, id: 'item-2', productId: other.id, quantity: 1 },
          product: other,
          assignedCopies: [9],
        },
      ],
    });
    expect(view.items.map((i) => i.product.slug)).toEqual(['tinto-espacial', 'moka-cohete']);
    expect(view.items[0]).toMatchObject({
      quantity: 2,
      unitPriceInCents: 9000000,
      subtotalInCents: 18000000,
      assignedCopies: [4, 5],
    });
    expect(view.items[1].assignedCopies).toEqual([9]);
  });

  it('returns exactly the keys of the items contract', () => {
    const dto = mapper.toResponse(details());
    expect(Object.keys(dto).sort()).toEqual([
      'amounts',
      'card',
      'createdAt',
      'customer',
      'delivery',
      'finalizedAt',
      'gatewayTransactionId',
      'id',
      'items',
      'needsReview',
      'reference',
      'reservationExpiresAt',
      'status',
    ]);
  });

  it.each([
    [TransactionStatus.Pending, 'PENDING'],
    [TransactionStatus.Approved, 'APPROVED'],
    [TransactionStatus.Declined, 'DECLINED'],
    [TransactionStatus.Voided, 'VOIDED'],
    [TransactionStatus.Error, 'ERROR'],
    [TransactionStatus.Expired, 'EXPIRED'],
  ])('serializes the status %s as the text %s', (status, text) => {
    const base = details();
    const view = mapper.toResponse({ ...base, transaction: { ...base.transaction, status } });
    expect(JSON.parse(JSON.stringify(view)).status).toBe(text);
  });
});
