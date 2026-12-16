import { NestExpressApplication } from '@nestjs/platform-express';
import { createTestApp } from '@test/support/test-app';
import { ownerTestDataSource, resetTestDb } from '@test/support/test-db';
import request from 'supertest';
import { seedProducts } from '@/database/seed';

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

  it('GET /api/v1/products returns the 28 products with imageUrl', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/products');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(28);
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

  it('GET /api/v1/products?q=colibri finds one product', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/products?q=colibri');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].slug).toBe('colibri-cafetero');
  });

  it('GET /api/v1/products?q=%25 treats the percent sign as text', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/products?q=%25');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it('GET /api/v1/products?q=%20%20 ignores a blank search', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/products?q=%20%20');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(28);
  });

  it('GET /api/v1/products combines availability and price filters', async () => {
    const res = await request(app.getHttpServer()).get(
      '/api/v1/products?availability=low&maxPriceInCents=7000000',
    );
    expect(res.status).toBe(200);
    expect(res.body.map((p: { slug: string }) => p.slug)).toEqual(['grano-vueltiao']);
  });

  it.each([
    ['availability=pronto', 'availability'],
    ['maxPriceInCents=abc', 'maxPriceInCents'],
    ['maxPriceInCents=0', 'maxPriceInCents'],
    ['maxPriceInCents=12.5', 'maxPriceInCents'],
    ['maxPriceInCents=99999999999999999999', 'maxPriceInCents'],
    [`q=${'a'.repeat(61)}`, 'q'],
    ['color=rojo', 'color'],
  ])('GET /api/v1/products?%s returns 400 VALIDATION_ERROR', async (query, field) => {
    const res = await request(app.getHttpServer()).get(`/api/v1/products?${query}`);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.fields).toHaveProperty(field);
  });

  it('GET /api/v1/products?availability=pronto keeps the field message', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/products?availability=pronto');
    expect(res.body.error.fields.availability).toBe(
      'availability must be one of the following values: available, low',
    );
  });
});
