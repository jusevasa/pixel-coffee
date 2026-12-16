import { NestExpressApplication } from '@nestjs/platform-express';
import { FakePaymentGateway } from '@test/fakes/fake-payment-gateway';
import { createTestApp } from '@test/support/test-app';
import request from 'supertest';
import { PaymentGateway } from '@/modules/payments/application/ports/out/payment-gateway.port';
import { AppErrors } from '@/shared/errors/app-errors';
import { err, ok } from '@/shared/utils/result';

const tokens = {
  acceptanceToken: 'acc_tok',
  acceptancePermalink: 'https://pasarela.example.com/acc.pdf',
  personalAuthToken: 'per_tok',
  personalAuthPermalink: 'https://pasarela.example.com/per.pdf',
};

const client = {
  publicKey: 'pub_test_fake',
  apiUrl: 'https://pasarela.example.com/v1',
  encryptionKey: '-----BEGIN PUBLIC KEY-----\nabc\n-----END PUBLIC KEY-----',
};

async function appWith(gateway: FakePaymentGateway): Promise<NestExpressApplication> {
  return (await createTestApp({
    providers: [{ provide: PaymentGateway, useValue: gateway }],
  })) as NestExpressApplication;
}

describe('payments', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    const gateway = new FakePaymentGateway();
    gateway.tokens = ok(tokens);
    gateway.clientConfig = ok(client);
    app = await appWith(gateway);
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/v1/payments/acceptance-tokens returns tokens and permalinks', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/payments/acceptance-tokens');
    expect(res.status).toBe(200);
    expect(res.body).toEqual(tokens);
  });

  it('returns the public payment config', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/payments/config');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ provider: 'acquirer', displayName: 'Acquirer', client });
  });

  it('no longer serves the tokenization key route', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/payments/tokenization-key');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});

describe('payments config failure', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    const gateway = new FakePaymentGateway();
    gateway.clientConfig = err(AppErrors.gatewayUnavailable());
    app = await appWith(gateway);
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/v1/payments/config returns 502 with the error envelope', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/payments/config');
    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe('GATEWAY_UNAVAILABLE');
  });
});

describe('payments throttle', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    const gateway = new FakePaymentGateway();
    gateway.tokens = ok(tokens);
    gateway.clientConfig = ok(client);
    app = await appWith(gateway);
  });

  afterAll(async () => {
    await app.close();
  });

  it.each(['/api/v1/payments/acceptance-tokens', '/api/v1/payments/config'])(
    'the twenty-first GET %s in a minute returns 429 RATE_LIMITED',
    async (path) => {
      const send = () => request(app.getHttpServer()).get(path);
      for (let i = 0; i < 20; i += 1) {
        expect((await send()).status).toBe(200);
      }
      const res = await send();
      expect(res.status).toBe(429);
      expect(res.body.error.code).toBe('RATE_LIMITED');
    },
  );
});
