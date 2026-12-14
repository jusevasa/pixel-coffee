import { NestExpressApplication } from '@nestjs/platform-express';
import { createTestApp } from '@test/support/test-app';
import request from 'supertest';
import { DataSource } from 'typeorm';

describe('health', () => {
  let app: NestExpressApplication;

  afterEach(async () => {
    jest.restoreAllMocks();
    await app.close();
  });

  it('returns ok when the database answers', async () => {
    app = (await createTestApp()) as NestExpressApplication;
    const res = await request(app.getHttpServer()).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', db: 'up' });
  });

  it('returns 503 when the database fails', async () => {
    app = (await createTestApp()) as NestExpressApplication;
    jest.spyOn(app.get(DataSource), 'query').mockRejectedValue(new Error('down'));
    const res = await request(app.getHttpServer()).get('/api/v1/health');
    expect(res.status).toBe(503);
    expect(res.body).toEqual({ status: 'error', db: 'down' });
  });
});
