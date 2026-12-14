import { resolve } from 'node:path';
import { NestExpressApplication } from '@nestjs/platform-express';
import { createTestApp } from '@test/support/test-app';
import request from 'supertest';

const IMAGE = '/media/products/tinto-espacial.v1.webp';
const REPO_ROOT = resolve(__dirname, '..', '..', '..');

describe('media', () => {
  let app: NestExpressApplication;

  afterEach(async () => {
    await app.close();
  });

  it('serves product images as webp when SERVE_MEDIA is on', async () => {
    app = (await createTestApp()) as NestExpressApplication;
    const res = await request(app.getHttpServer()).get(IMAGE);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('image/webp');
    expect((res.body as Buffer).subarray(8, 12).toString('ascii')).toBe('WEBP');
  });

  it('returns 404 when SERVE_MEDIA is off', async () => {
    app = (await createTestApp({ config: { serveMedia: false } })) as NestExpressApplication;
    const res = await request(app.getHttpServer()).get(IMAGE);
    expect(res.status).toBe(404);
  });

  it.each(['/media/products/nope.v1.webp', '/media/products-nope', '/media-nope'])(
    'answers %s with the uniform 404 without leaking paths',
    async (path) => {
      app = (await createTestApp()) as NestExpressApplication;
      const res = await request(app.getHttpServer()).get(path);
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
      expect(res.text).not.toContain(REPO_ROOT);
      expect(res.text).not.toContain('ENOENT');
    },
  );

  it.each(['/media', '/media/', '/media/products', '/media/products/'])(
    'does not list or redirect the directory %s',
    async (path) => {
      app = (await createTestApp()) as NestExpressApplication;
      const res = await request(app.getHttpServer()).get(path);
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    },
  );

  it.each([
    '/media/source/tinto-espacial.json',
    '/media/build.ts',
    '/media/grids.ts',
    '/media/build.test.ts',
    '/media/tsconfig.json',
    '/media/products/..%2fsource%2ftinto-espacial.json',
    '/media/products/..%2fbuild.ts',
  ])('serves only product images, not %s', async (path) => {
    app = (await createTestApp()) as NestExpressApplication;
    const res = await request(app.getHttpServer()).get(path);
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it.each([
    '/media/..%2fpackage.json',
    '/media/%2e%2e%2f.env',
    '/media/products/..%2f..%2fpackage.json',
  ])('does not serve files outside the media folder: %s', async (path) => {
    app = (await createTestApp()) as NestExpressApplication;
    const res = await request(app.getHttpServer()).get(path);
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('does not require the origin header and keeps it on /api', async () => {
    app = (await createTestApp({
      config: { originVerifySecret: 's3cr3t' },
    })) as NestExpressApplication;
    const media = await request(app.getHttpServer()).get(IMAGE);
    expect(media.status).toBe(200);
    const api = await request(app.getHttpServer()).get('/api/v1/health');
    expect(api.status).toBe(403);
  });

  it('keeps media outside the api prefix', async () => {
    app = (await createTestApp()) as NestExpressApplication;
    const res = await request(app.getHttpServer()).get(`/api${IMAGE}`);
    expect(res.status).toBe(404);
  });
});
