import { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { PAYMENT_GATEWAY } from '../../src/modules/payments/application/payment-gateway.port';
import { AppErrors } from '../../src/shared/app-error';
import { err, ok } from '../../src/shared/result';
import { createTestApp } from '../support/test-app';

const tokens = {
  acceptanceToken: 'acc_tok',
  acceptancePermalink: 'https://wompi.test/acc.pdf',
  personalAuthToken: 'per_tok',
  personalAuthPermalink: 'https://wompi.test/per.pdf',
};

const pem = '-----BEGIN PUBLIC KEY-----\nabc\n-----END PUBLIC KEY-----';

describe('payments', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    const gateway = {
      getAcceptanceTokens: () => Promise.resolve(ok(tokens)),
      getTokenizationKey: () => Promise.resolve(ok(pem)),
    };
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

  it('GET /api/v1/payments/tokenization-key returns the public key', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/payments/tokenization-key');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ publicKey: pem });
  });
});

describe('payments tokenization key failure', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    const gateway = {
      getTokenizationKey: () => Promise.resolve(err(AppErrors.gatewayUnavailable())),
    };
    app = (await createTestApp({
      providers: [{ provide: PAYMENT_GATEWAY, useValue: gateway }],
    })) as NestExpressApplication;
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/v1/payments/tokenization-key returns 502 with the error envelope', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/payments/tokenization-key');
    expect(res.status).toBe(502);
    expect(res.body.error.code).toBe('GATEWAY_UNAVAILABLE');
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
