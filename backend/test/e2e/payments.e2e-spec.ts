import { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { PAYMENT_GATEWAY } from '../../src/modules/payments/application/payment-gateway.port';
import { ok } from '../../src/shared/result';
import { createTestApp } from '../support/test-app';

const tokens = {
  acceptanceToken: 'acc_tok',
  acceptancePermalink: 'https://wompi.test/acc.pdf',
  personalAuthToken: 'per_tok',
  personalAuthPermalink: 'https://wompi.test/per.pdf',
};

describe('payments', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    const gateway = { getAcceptanceTokens: () => Promise.resolve(ok(tokens)) };
    app = (await createTestApp({
      providers: [{ provide: PAYMENT_GATEWAY, useValue: gateway }],
    })) as NestExpressApplication;
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/v1/payments/acceptance-tokens returns tokens and permalinks', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/payments/acceptance-tokens');
    expect(res.status).toBe(200);
    expect(res.body).toEqual(tokens);
  });
});

describe('payments throttle', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    const gateway = { getAcceptanceTokens: () => Promise.resolve(ok(tokens)) };
    app = (await createTestApp({
      providers: [{ provide: PAYMENT_GATEWAY, useValue: gateway }],
    })) as NestExpressApplication;
  });

  afterAll(async () => {
    await app.close();
  });

  it('the twenty-first GET in a minute returns 429 RATE_LIMITED', async () => {
    const send = () => request(app.getHttpServer()).get('/api/v1/payments/acceptance-tokens');
    for (let i = 0; i < 20; i += 1) {
      expect((await send()).status).toBe(200);
    }
    const res = await send();
    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('RATE_LIMITED');
  });
});
