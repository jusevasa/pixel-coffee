import { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { seedProducts } from '../../src/database/seed';
import { createTestApp } from '../support/test-app';
import { ownerTestDataSource, resetTestDb } from '../support/test-db';

describe('products', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    await resetTestDb();
    const owner = await ownerTestDataSource();
    await seedProducts(owner);
    await owner.destroy();
    app = (await createTestApp()) as NestExpressApplication;
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/v1/products returns eight products with imageUrl', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/products');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(8);
    expect(res.body[0]).toEqual({
      id: expect.any(String),
      slug: 'tinto-espacial',
      name: 'Tinto espacial',
      description: expect.any(String),
      imageUrl: '/media/products/tinto-espacial.v1.webp',
      priceInCents: 9000000,
      editionSize: 10,
      stock: 7,
    });
  });

  it('GET /api/v1/products/tinto-espacial returns stock 7', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/products/tinto-espacial');
    expect(res.status).toBe(200);
    expect(res.body.slug).toBe('tinto-espacial');
    expect(res.body.stock).toBe(7);
    expect(res.body).not.toHaveProperty('nextCopyNumber');
  });

  it.each(['UPPER', 'bad_slug', 'a'.repeat(61)])(
    'GET /api/v1/products/%s returns 400 VALIDATION_ERROR',
    async (slug) => {
      const res = await request(app.getHttpServer()).get(`/api/v1/products/${slug}`);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.fields).toHaveProperty('slug');
    },
  );

  it('GET /api/v1/products/no-existe returns 404 NOT_FOUND', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/products/no-existe');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
