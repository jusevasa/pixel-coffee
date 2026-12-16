import { randomUUID } from 'node:crypto';
import { NestExpressApplication } from '@nestjs/platform-express';
import { FakePaymentGateway } from '@test/fakes/fake-payment-gateway';
import { createTestApp } from '@test/support/test-app';
import { ownerTestDataSource, resetTestDb } from '@test/support/test-db';
import request from 'supertest';
import { seedProducts } from '@/database/seed';
import { PaymentGateway } from '@/modules/payments/application/ports/out/payment-gateway.port';
import { GatewayStatus } from '@/modules/payments/domain/enums/gateway-status.enum';
import { GatewayTransaction } from '@/modules/payments/domain/interfaces/gateway-transaction.interface';
import { AcquirerEventBody } from '@/modules/payments/infrastructure/gateways/acquirer/acquirer-event-body';
import { eventChecksum } from '@/modules/payments/infrastructure/gateways/acquirer/acquirer-signatures';
import { AppErrors } from '@/shared/errors/app-errors';
import { err, ok } from '@/shared/utils/result';

const EVENTS_SECRET = 'test_events_secret_vector';
const JWT = 'aaaa.bbbb.cccc';
const ACQUIRER_ID = 'acquirer-webhook-1';

function purchase(productId: string) {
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
  };
}

function signedEvent(reference: string, status: string, id = ACQUIRER_ID): AcquirerEventBody {
  const body: AcquirerEventBody = {
    event: 'transaction.updated',
    data: { transaction: { id, reference, status, status_message: null } },
    signature: { properties: ['transaction.id', 'transaction.status'], checksum: '' },
    timestamp: 1765620000,
    environment: 'test',
  };
  body.signature.checksum = eventChecksum(body, EVENTS_SECRET);
  return body;
}

interface TransactionBody {
  status: string;
  items: { assignedCopies: number[]; product: { stock: number } }[];
}

describe('acquirer webhook', () => {
  let app: NestExpressApplication;
  let gateway: FakePaymentGateway;
  let transactionId: string;
  let reference: string;
  let accessToken: string;

  const approvedLookup = (): GatewayTransaction => ({
    id: ACQUIRER_ID,
    reference,
    status: GatewayStatus.Approved,
    statusMessage: null,
    amountInCents: 0,
    currency: 'COP',
  });

  const send = (body: AcquirerEventBody, checksum = body.signature.checksum) =>
    request(app.getHttpServer())
      .post('/api/v1/webhooks/acquirer')
      .set('x-event-checksum', checksum)
      .send(body);

  const detail = async (): Promise<TransactionBody> => {
    gateway.lookups.clear();
    const res = await request(app.getHttpServer())
      .get(`/api/v1/transactions/${transactionId}`)
      .set('Authorization', `Bearer ${accessToken}`);
    return res.body as TransactionBody;
  };

  beforeEach(async () => {
    await resetTestDb();
    const owner = await ownerTestDataSource();
    await seedProducts(owner);
    await owner.destroy();
    gateway = new FakePaymentGateway();
    app = (await createTestApp({
      providers: [{ provide: PaymentGateway, useValue: gateway }],
    })) as NestExpressApplication;
    const product = await request(app.getHttpServer()).get('/api/v1/products/tinto-espacial');
    const productId = (product.body as { id: string }).id;
    gateway.chargeResult = ok({
      id: ACQUIRER_ID,
      reference: 'PC-000001-3F9A1C',
      status: GatewayStatus.Pending,
      statusMessage: null,
      amountInCents: 0,
      currency: 'COP',
    });
    const created = await request(app.getHttpServer())
      .post('/api/v1/transactions')
      .set('Idempotency-Key', randomUUID())
      .send(purchase(productId));
    const createdBody = created.body as { id: string; reference: string; accessToken: string };
    transactionId = createdBody.id;
    reference = createdBody.reference;
    accessToken = createdBody.accessToken;
    gateway.lookups.clear();
  });

  afterEach(async () => {
    await app.close();
  });

  it('webhook with a valid signature approves the transaction', async () => {
    gateway.lookups.set(ACQUIRER_ID, ok(approvedLookup()));
    const res = await send(signedEvent(reference, 'APPROVED'));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ received: true });
    const after = await detail();
    expect(after.status).toBe('APPROVED');
    expect(after.items[0].assignedCopies).toEqual([4]);
  });

  it('webhook with a bad signature returns 401', async () => {
    gateway.lookups.set(ACQUIRER_ID, ok(approvedLookup()));
    const res = await send(signedEvent(reference, 'APPROVED'), 'f'.repeat(64));
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
    expect((await detail()).status).toBe('PENDING');
  });

  it('webhook_with_unknown_reference_returns_200', async () => {
    gateway.lookups.set(ACQUIRER_ID, ok({ ...approvedLookup(), reference: 'FOREIGN-1' }));
    const res = await send(signedEvent('FOREIGN-1', 'APPROVED'));
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ received: true });
    expect((await detail()).status).toBe('PENDING');
  });

  it('webhook delivered twice assigns the copy once', async () => {
    gateway.lookups.set(ACQUIRER_ID, ok(approvedLookup()));
    const event = signedEvent(reference, 'APPROVED');
    expect((await send(event)).status).toBe(200);
    expect((await send(event)).status).toBe(200);
    const after = await detail();
    expect(after.items[0].assignedCopies).toEqual([4]);
    expect(after.items[0].product.stock).toBe(6);
  });

  it('webhook returns 502 when the gateway lookup fails', async () => {
    gateway.lookups.set(ACQUIRER_ID, err(AppErrors.gatewayUnavailable()));
    const res = await send(signedEvent(reference, 'APPROVED'));
    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe('GATEWAY_UNAVAILABLE');
    expect((await detail()).status).toBe('PENDING');
  });

  it('answers 404 for an unknown provider', async () => {
    gateway.lookups.set(ACQUIRER_ID, ok(approvedLookup()));
    const res = await request(app.getHttpServer())
      .post('/api/v1/webhooks/paypal')
      .send(signedEvent(reference, 'APPROVED'));
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
    expect((await detail()).status).toBe('PENDING');
  });

  it('webhook for another event type returns 200 without touching anything', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/webhooks/acquirer')
      .send({ event: 'nequi_token.updated', data: {} });
    expect(res.status).toBe(200);
    expect((await detail()).status).toBe('PENDING');
  });
});
