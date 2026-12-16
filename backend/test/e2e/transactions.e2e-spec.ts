import { randomUUID } from 'node:crypto';
import { NestExpressApplication } from '@nestjs/platform-express';
import { FakePaymentGateway } from '@test/fakes/fake-payment-gateway';
import { createTestApp } from '@test/support/test-app';
import { ownerTestDataSource, resetTestDb } from '@test/support/test-db';
import request from 'supertest';
import { seedProducts } from '@/database/seed';
import { PaymentGateway } from '@/modules/payments/application/ports/out/payment-gateway.port';
import { GatewayStatus } from '@/modules/payments/domain/enums/gateway-status.enum';
import { ok } from '@/shared/utils/result';

const JWT = 'aaaa.bbbb.cccc';

function body(productId: string, overrides: Record<string, unknown> = {}) {
  return {
    items: [{ productId, quantity: 1 }],
    customer: { email: 'laura@correo.com', fullName: 'Laura Gómez', phone: '300 123 4567' },
    delivery: { cityCode: 'BOG', addressLine: 'Calle 1 # 2-3', addressDetail: 'Apto 401' },
    payment: {
      cardToken: 'tok_test_12345678',
      installments: 1,
      brand: 'VISA',
      last4: '4242',
      acceptanceToken: JWT,
      personalAuthToken: JWT,
    },
    ...overrides,
  };
}

async function reseed(): Promise<void> {
  await resetTestDb();
  const owner = await ownerTestDataSource();
  await seedProducts(owner);
  await owner.destroy();
}

interface ProductBody {
  id: string;
  slug: string;
  stock: number;
}

async function productOf(app: NestExpressApplication, slug: string): Promise<ProductBody> {
  const res = await request(app.getHttpServer()).get(`/api/v1/products/${slug}`);
  return res.body as ProductBody;
}

async function stockOf(app: NestExpressApplication, slug: string): Promise<number> {
  return (await productOf(app, slug)).stock;
}

describe('transactions', () => {
  let app: NestExpressApplication;
  let gateway: FakePaymentGateway;
  let tintoId: string;

  const post = (key: string | null, payload: unknown) => {
    const req = request(app.getHttpServer()).post('/api/v1/transactions');
    if (key) req.set('Idempotency-Key', key);
    return req.send(payload as object);
  };

  beforeEach(async () => {
    await reseed();
    gateway = new FakePaymentGateway();
    app = (await createTestApp({
      providers: [{ provide: PaymentGateway, useValue: gateway }],
    })) as NestExpressApplication;
    tintoId = (await productOf(app, 'tinto-espacial')).id;
  });

  afterEach(async () => {
    await app.close();
  });

  it('POST /api/v1/transactions without Idempotency-Key returns 400', async () => {
    const res = await post(null, body(tintoId));
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.fields).toHaveProperty('Idempotency-Key');
  });

  it('POST /api/v1/transactions with a key that is not a uuid v4 returns 400', async () => {
    const res = await post('not-a-key', body(tintoId));
    expect(res.status).toBe(400);
    expect(res.body.error.fields).toHaveProperty('Idempotency-Key');
  });

  it('POST /api/v1/transactions creates PENDING and lowers stock to 6', async () => {
    const res = await post(randomUUID(), body(tintoId));
    expect(res.status).toBe(201);
    expect(res.body.status).toBe('PENDING');
    expect(res.body.reference).toMatch(/^PC-000001-[0-9A-F]{6}$/);
    expect(res.body.customer.maskedEmail).toBe('l***@correo.com');
    expect(JSON.stringify(res.body)).not.toContain('laura@correo.com');
    expect(await stockOf(app, 'tinto-espacial')).toBe(6);
  });

  it('POST twice with the same key returns the same id and charges once', async () => {
    const key = randomUUID();
    const first = await post(key, body(tintoId));
    const second = await post(key, body(tintoId));
    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    expect(second.body.id).toBe(first.body.id);
    expect(gateway.chargeCalls).toHaveLength(1);
    expect(await stockOf(app, 'tinto-espacial')).toBe(6);
  });

  it('POST twice with the same key and fresh consent tokens returns the first id', async () => {
    const key = randomUUID();
    const first = await post(key, body(tintoId));
    const fresh = body(tintoId);
    fresh.payment.acceptanceToken = 'dddd.eeee.ffff';
    fresh.payment.personalAuthToken = 'gggg.hhhh.iiii';
    const second = await post(key, fresh);
    expect(second.status).toBe(201);
    expect(second.body.id).toBe(first.body.id);
    expect(gateway.chargeCalls).toHaveLength(1);
    expect(await stockOf(app, 'tinto-espacial')).toBe(6);
  });

  it('POST with the same key and another body returns 422 IDEMPOTENCY_CONFLICT', async () => {
    const key = randomUUID();
    await post(key, body(tintoId));
    const res = await post(key, body(tintoId, { items: [{ productId: tintoId, quantity: 2 }] }));
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('IDEMPOTENCY_CONFLICT');
  });

  it('POST with an unknown field returns 400 VALIDATION_ERROR', async () => {
    const res = await post(randomUUID(), { ...body(tintoId), coupon: 'FREE' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('POST for grano-dormilon returns 409 OUT_OF_STOCK', async () => {
    const sold = await productOf(app, 'grano-dormilon');
    const res = await post(randomUUID(), body(sold.id));
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('OUT_OF_STOCK');
    expect(res.body.error.shortages).toEqual([{ productId: sold.id, requested: 1, available: 0 }]);
  });

  it('POST with two works approved returns two items with their copies', async () => {
    gateway.chargeResult = ok({
      id: 'acquirer-2',
      reference: 'PC-000001-3F9A1C',
      status: GatewayStatus.Approved,
      statusMessage: null,
      amountInCents: 0,
      currency: 'COP',
    });
    const moka = await productOf(app, 'moka-cohete');
    const res = await post(
      randomUUID(),
      body(tintoId, {
        items: [
          { productId: tintoId, quantity: 2 },
          { productId: moka.id, quantity: 1 },
        ],
      }),
    );
    expect(res.status).toBe(201);
    expect(res.body.status).toBe('APPROVED');
    expect(res.body.items).toHaveLength(2);
    const bySlug = new Map(
      (res.body.items as { product: { slug: string }; assignedCopies: number[] }[]).map((i) => [
        i.product.slug,
        i,
      ]),
    );
    expect(bySlug.get('tinto-espacial')?.assignedCopies).toHaveLength(2);
    expect(bySlug.get('moka-cohete')?.assignedCopies).toHaveLength(1);
    expect(res.body.amounts.subtotalInCents).toBe(2 * 9000000 + 8500000);
  });

  it('POST with two short works returns 409 with both shortages', async () => {
    const sold = await productOf(app, 'grano-dormilon');
    const first = await post(
      randomUUID(),
      body(tintoId, { items: [{ productId: tintoId, quantity: 5 }] }),
    );
    expect(first.status).toBe(201);
    const res = await post(
      randomUUID(),
      body(tintoId, {
        items: [
          { productId: tintoId, quantity: 3 },
          { productId: sold.id, quantity: 2 },
        ],
      }),
    );
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('OUT_OF_STOCK');
    expect(res.body.error.shortages).toHaveLength(2);
    expect(res.body.error.shortages).toEqual(
      expect.arrayContaining([
        { productId: sold.id, requested: 2, available: 0 },
        { productId: tintoId, requested: 3, available: 2 },
      ]),
    );
  });

  it.each([
    ['empty items', () => []],
    [
      'eleven items',
      (ids: string[]) => ids.slice(0, 11).map((productId) => ({ productId, quantity: 1 })),
    ],
    [
      'a repeated product',
      (ids: string[]) => [
        { productId: ids[0], quantity: 1 },
        { productId: ids[0], quantity: 1 },
      ],
    ],
  ])('POST with %s returns 400 VALIDATION_ERROR and never charges', async (_label, build) => {
    const ids: string[] = Array.from({ length: 11 }, () => randomUUID());
    ids[0] = tintoId;
    const res = await post(randomUUID(), body(tintoId, { items: build(ids) }));
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(gateway.chargeCalls).toHaveLength(0);
  });

  it.each([
    ['a missing productId', () => ({ quantity: 1 }), 'items.0.productId'],
    [
      'a productId that is not a uuid',
      () => ({ productId: 'abc', quantity: 1 }),
      'items.0.productId',
    ],
    ['quantity 0', (id: string) => ({ productId: id, quantity: 0 }), 'items.0.quantity'],
    ['quantity 6', (id: string) => ({ productId: id, quantity: 6 }), 'items.0.quantity'],
    ['quantity 1.5', (id: string) => ({ productId: id, quantity: 1.5 }), 'items.0.quantity'],
    [
      'quantity as a string',
      (id: string) => ({ productId: id, quantity: '1' }),
      'items.0.quantity',
    ],
  ])(
    'POST with %s returns 400 with the nested field and never charges',
    async (_label, build, key) => {
      const res = await post(randomUUID(), body(tintoId, { items: [build(tintoId)] }));
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.fields).toHaveProperty([key]);
      expect(gateway.chargeCalls).toHaveLength(0);
    },
  );

  it('POST with an invalid phone returns 400 with fields', async () => {
    const res = await post(
      randomUUID(),
      body(tintoId, {
        customer: { email: 'laura@correo.com', fullName: 'Laura Gómez', phone: '3001abc567' },
      }),
    );
    expect(res.status).toBe(400);
    expect(res.body.error.fields).toHaveProperty(['customer.phone']);
  });

  it('POST with a phone the domain rejects returns 400 with fields', async () => {
    const res = await post(
      randomUUID(),
      body(tintoId, {
        customer: { email: 'laura@correo.com', fullName: 'Laura Gómez', phone: '1234567' },
      }),
    );
    expect(res.status).toBe(400);
    expect(res.body.error.fields).toHaveProperty(['customer.phone']);
  });

  it.each([
    ['customer', undefined],
    ['payment', []],
    ['delivery', null],
  ])('POST with %s as %j returns 400 and never charges', async (field, value) => {
    const res = await post(randomUUID(), { ...body(tintoId), [field]: value });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.fields).toHaveProperty(field);
    expect(gateway.chargeCalls).toHaveLength(0);
  });

  it('GET /api/v1/transactions/not-a-uuid returns 400', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/transactions/not-a-uuid');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('GET an unknown transaction id returns 404 NOT_FOUND', async () => {
    const res = await request(app.getHttpServer()).get(`/api/v1/transactions/${randomUUID()}`);
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('POST returns an accessToken, the same one when the purchase is replayed', async () => {
    const key = randomUUID();
    const first = await post(key, body(tintoId));
    const replay = await post(key, body(tintoId));
    expect(first.status).toBe(201);
    expect(first.body.accessToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(replay.body.id).toBe(first.body.id);
    expect(replay.body.accessToken).toBe(first.body.accessToken);
  });

  it('GET without the accessToken of that transaction answers 404', async () => {
    const mine = await post(randomUUID(), body(tintoId));
    const other = await post(randomUUID(), body(tintoId));
    const url = `/api/v1/transactions/${mine.body.id}`;

    const anonymous = await request(app.getHttpServer()).get(url);
    const foreign = await request(app.getHttpServer())
      .get(url)
      .set('Authorization', `Bearer ${other.body.accessToken}`);
    const malformed = await request(app.getHttpServer()).get(url).set('Authorization', 'Bearer x');

    for (const res of [anonymous, foreign, malformed]) {
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    }
  });

  it('GET shows the name given with the order even if a later purchase reuses the email', async () => {
    const first = await post(randomUUID(), body(tintoId));
    const second = body(tintoId);
    second.customer.fullName = 'Otra Persona';
    await post(randomUUID(), second);

    const res = await request(app.getHttpServer())
      .get(`/api/v1/transactions/${first.body.id}`)
      .set('Authorization', `Bearer ${first.body.accessToken}`);

    expect(res.status).toBe(200);
    expect(res.body.customer.fullName).toBe(first.body.customer.fullName);
    expect(res.body.customer.fullName).not.toBe('Otra Persona');
  });

  it('GET an approved transaction shows copy 4 and product stock 6', async () => {
    gateway.chargeResult = ok({
      id: 'acquirer-1',
      reference: 'PC-000001-3F9A1C',
      status: GatewayStatus.Approved,
      statusMessage: null,
      amountInCents: 0,
      currency: 'COP',
    });
    const created = await post(randomUUID(), body(tintoId));
    expect(created.status).toBe(201);
    const res = await request(app.getHttpServer())
      .get(`/api/v1/transactions/${created.body.id}`)
      .set('Authorization', `Bearer ${created.body.accessToken}`);
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('APPROVED');
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0].assignedCopies).toEqual([4]);
    expect(res.body.items[0].product.stock).toBe(6);
    expect(res.body).not.toHaveProperty('statusMessage');
    expect(res.body.amounts).not.toHaveProperty('unitPriceInCents');
    expect(res.body.delivery.status).toBe('ASSIGNED');
  });

  it('GET returns gatewayTransactionId and no longer returns providerTransactionId', async () => {
    gateway.chargeResult = ok({
      id: 'gw-1',
      reference: 'PC-000001-3F9A1C',
      status: GatewayStatus.Approved,
      statusMessage: null,
      amountInCents: 0,
      currency: 'COP',
    });
    const created = await post(randomUUID(), body(tintoId));
    expect(created.body.gatewayTransactionId).toBe('gw-1');
    const res = await request(app.getHttpServer())
      .get(`/api/v1/transactions/${created.body.id}`)
      .set('Authorization', `Bearer ${created.body.accessToken}`);
    expect(res.status).toBe(200);
    expect(res.body.gatewayTransactionId).toBe('gw-1');
    expect(res.body).not.toHaveProperty('providerTransactionId');
    expect(res.body).not.toHaveProperty('paymentProvider');
  });

  it('quote returns the items and 19100000 for 2 Tinto espacial to BOG', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/transactions/quote')
      .send({ items: [{ productId: tintoId, quantity: 2 }], cityCode: 'BOG' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      items: [
        {
          productId: tintoId,
          quantity: 2,
          unitPriceInCents: 9000000,
          subtotalInCents: 18000000,
          available: 7,
        },
      ],
      cityCode: 'BOG',
      cityName: 'Bogotá',
      subtotalInCents: 18000000,
      baseFeeInCents: 300000,
      deliveryFeeInCents: 800000,
      totalInCents: 19100000,
      currency: 'COP',
    });
  });

  it('quote with two works charges the fees once', async () => {
    const moka = await productOf(app, 'moka-cohete');
    const res = await request(app.getHttpServer())
      .post('/api/v1/transactions/quote')
      .send({
        items: [
          { productId: tintoId, quantity: 1 },
          { productId: moka.id, quantity: 2 },
        ],
        cityCode: 'BOG',
      });
    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(2);
    expect(res.body.subtotalInCents).toBe(9000000 + 2 * 8500000);
    expect(res.body.totalInCents).toBe(9000000 + 2 * 8500000 + 300000 + 800000);
  });

  it('quote with short works returns 409 with every shortage', async () => {
    const sold = await productOf(app, 'grano-dormilon');
    const res = await request(app.getHttpServer())
      .post('/api/v1/transactions/quote')
      .send({
        items: [
          { productId: tintoId, quantity: 5 },
          { productId: sold.id, quantity: 1 },
        ],
        cityCode: 'BOG',
      });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('OUT_OF_STOCK');
    expect(res.body.error.shortages).toEqual([{ productId: sold.id, requested: 1, available: 0 }]);
  });

  it.each([
    ['empty items', () => []],
    [
      'eleven items',
      (ids: string[]) => ids.slice(0, 11).map((productId) => ({ productId, quantity: 1 })),
    ],
    [
      'a repeated product',
      (ids: string[]) => [
        { productId: ids[0], quantity: 1 },
        { productId: ids[0], quantity: 1 },
      ],
    ],
  ])('quote with %s returns 400 VALIDATION_ERROR', async (_label, build) => {
    const ids: string[] = Array.from({ length: 11 }, () => randomUUID());
    ids[0] = tintoId;
    const res = await request(app.getHttpServer())
      .post('/api/v1/transactions/quote')
      .send({ items: build(ids), cityCode: 'BOG' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('quote with an unknown city returns 400', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/transactions/quote')
      .send({ items: [{ productId: tintoId, quantity: 2 }], cityCode: 'XXX' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('transactions throttling', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    await reseed();
    app = (await createTestApp({
      providers: [{ provide: PaymentGateway, useValue: new FakePaymentGateway() }],
    })) as NestExpressApplication;
  });

  afterAll(async () => {
    await app.close();
  });

  it('the eleventh POST in a minute returns 429 RATE_LIMITED', async () => {
    const send = () =>
      request(app.getHttpServer())
        .post('/api/v1/transactions')
        .set('Idempotency-Key', randomUUID())
        .send({});
    for (let i = 0; i < 10; i += 1) {
      expect((await send()).status).toBe(400);
    }
    const res = await send();
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('RATE_LIMITED');
  });
});
