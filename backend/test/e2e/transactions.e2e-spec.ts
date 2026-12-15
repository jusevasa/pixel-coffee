import { randomUUID } from 'node:crypto';
import { NestExpressApplication } from '@nestjs/platform-express';
import { FakePaymentGateway } from '@test/fakes/fake-payment-gateway';
import { createTestApp } from '@test/support/test-app';
import { ownerTestDataSource, resetTestDb } from '@test/support/test-db';
import request from 'supertest';
import { seedProducts } from '@/database/seed';
import { PAYMENT_GATEWAY } from '@/modules/payments/application/ports/out/payment-gateway.port';
import { ok } from '@/shared/result';

const JWT = 'aaaa.bbbb.cccc';

function body(productId: string, overrides: Record<string, unknown> = {}) {
  return {
    productId,
    quantity: 1,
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
      providers: [{ provide: PAYMENT_GATEWAY, useValue: gateway }],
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
    const res = await post(key, body(tintoId, { quantity: 2 }));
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

  it('GET an approved transaction shows copy 4 and product stock 6', async () => {
    gateway.chargeResult = ok({
      id: 'wompi-1',
      reference: 'PC-000001-3F9A1C',
      status: 'APPROVED',
      statusMessage: null,
    });
    const created = await post(randomUUID(), body(tintoId));
    expect(created.status).toBe(201);
    const res = await request(app.getHttpServer()).get(`/api/v1/transactions/${created.body.id}`);
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('APPROVED');
    expect(res.body.assignedCopies).toEqual([4]);
    expect(res.body.product.stock).toBe(6);
    expect(res.body.delivery.status).toBe('ASSIGNED');
  });

  it('GET returns gatewayTransactionId and no longer returns wompiTransactionId', async () => {
    gateway.chargeResult = ok({
      id: 'gw-1',
      reference: 'PC-000001-3F9A1C',
      status: 'APPROVED',
      statusMessage: null,
    });
    const created = await post(randomUUID(), body(tintoId));
    expect(created.body.gatewayTransactionId).toBe('gw-1');
    const res = await request(app.getHttpServer()).get(`/api/v1/transactions/${created.body.id}`);
    expect(res.status).toBe(200);
    expect(res.body.gatewayTransactionId).toBe('gw-1');
    expect(res.body).not.toHaveProperty('wompiTransactionId');
    expect(res.body).not.toHaveProperty('paymentProvider');
  });

  it('quote returns 19100000 for 2 Tinto espacial to BOG', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/transactions/quote')
      .send({ productId: tintoId, quantity: 2, cityCode: 'BOG' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      productId: tintoId,
      quantity: 2,
      cityCode: 'BOG',
      cityName: 'Bogotá',
      unitPriceInCents: 9000000,
      subtotalInCents: 18000000,
      baseFeeInCents: 300000,
      deliveryFeeInCents: 800000,
      totalInCents: 19100000,
      currency: 'COP',
      available: 7,
    });
  });

  it('quote with an unknown city returns 400', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/transactions/quote')
      .send({ productId: tintoId, quantity: 2, cityCode: 'XXX' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('transactions throttling', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    await reseed();
    app = (await createTestApp({
      providers: [{ provide: PAYMENT_GATEWAY, useValue: new FakePaymentGateway() }],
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
