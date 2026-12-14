import { NestExpressApplication } from '@nestjs/platform-express';
import { createTestApp } from '@test/support/test-app';
import request from 'supertest';

describe('delivery', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    app = (await createTestApp()) as NestExpressApplication;
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/v1/delivery/cities returns base fee and ten cities', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/delivery/cities');
    expect(res.status).toBe(200);
    expect(res.body.baseFeeInCents).toBe(300000);
    expect(res.body.cities).toHaveLength(10);
    expect(res.body.cities[0]).toEqual({
      code: 'BOG',
      name: 'Bogotá',
      deliveryFeeInCents: 800000,
    });
  });
});
