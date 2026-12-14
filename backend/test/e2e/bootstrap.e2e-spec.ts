import { Body, Controller, Get, Inject, Logger, Module, Post } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { createTestApp } from '@test/support/test-app';
import { Type } from 'class-transformer';
import { IsEmail, IsString, ValidateNested } from 'class-validator';
import request from 'supertest';
import { configureApp } from '@/bootstrap';
import { APP_CONFIG, AppConfig } from '@/config/app-config';
import { loadConfig } from '@/config/load-config';
import { CLOCK, Clock } from '@/shared/clock.port';
import { ID_GENERATOR, IdGenerator } from '@/shared/id-generator.port';

class CustomerDto {
  @IsEmail()
  email!: string;
}

class CreateDto {
  @IsString()
  name!: string;

  @ValidateNested()
  @Type(() => CustomerDto)
  customer!: CustomerDto;
}

@Controller('probe')
class ProbeController {
  @Post()
  create(@Body() dto: CreateDto): CreateDto {
    return dto;
  }
}

const FEATURE_TOKEN = Symbol('FEATURE_TOKEN');

@Controller('feature')
class FeatureController {
  constructor(@Inject(FEATURE_TOKEN) private readonly value: string) {}

  @Get()
  read(): { value: string } {
    return { value: this.value };
  }
}

@Module({
  controllers: [FeatureController],
  providers: [{ provide: FEATURE_TOKEN, useValue: 'real' }],
})
class FeatureModule {}

describe('bootstrap', () => {
  let app: NestExpressApplication;

  afterEach(async () => {
    jest.restoreAllMocks();
    await app.close();
  });

  it('unknown route returns uniform 404 body', async () => {
    app = (await createTestApp()) as NestExpressApplication;
    const res = await request(app.getHttpServer()).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
    expect(typeof res.body.error.message).toBe('string');
  });

  it('sets security headers', async () => {
    app = (await createTestApp()) as NestExpressApplication;
    const res = await request(app.getHttpServer()).get('/api/nope');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('DENY');
    expect(res.headers['strict-transport-security']).toContain('max-age=31536000');
  });

  it('rejects bodies over 16kb', async () => {
    app = (await createTestApp()) as NestExpressApplication;
    const res = await request(app.getHttpServer())
      .post('/api/anything')
      .send({ filler: 'x'.repeat(20 * 1024) });
    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });

  it('requires x-origin-verify when configured', async () => {
    app = (await createTestApp({
      config: { originVerifySecret: 's3cr3t' },
    })) as NestExpressApplication;
    const missing = await request(app.getHttpServer()).get('/api/nope');
    expect(missing.status).toBe(403);
    expect(missing.body.error.code).toBe('FORBIDDEN');
    const wrong = await request(app.getHttpServer())
      .get('/api/nope')
      .set('x-origin-verify', 'nope');
    expect(wrong.status).toBe(403);
    const ok = await request(app.getHttpServer()).get('/api/nope').set('x-origin-verify', 's3cr3t');
    expect(ok.status).toBe(404);
  });

  it('exposes config, clock and id generator globally with overrides applied', async () => {
    const fixed = { now: () => new Date('2026-01-01T00:00:00Z') };
    app = (await createTestApp({
      config: { port: 4321 },
      providers: [{ provide: CLOCK, useValue: fixed }],
    })) as NestExpressApplication;
    expect(app.get<AppConfig>(APP_CONFIG).port).toBe(4321);
    expect(app.get<AppConfig>(APP_CONFIG).db.name).toBe('pixel_coffee_test');
    expect(app.get<Clock>(CLOCK)).toBe(fixed);
    expect(app.get<IdGenerator>(ID_GENERATOR).uuid()).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('overrides a provider declared by a non-shared module', async () => {
    const moduleRef = await Test.createTestingModule({ imports: [FeatureModule] })
      .overrideProvider(FEATURE_TOKEN)
      .useValue('fake')
      .compile();
    app = moduleRef.createNestApplication<NestExpressApplication>({ logger: false });
    await app.init();
    const res = await request(app.getHttpServer()).get('/feature');
    expect(res.body).toEqual({ value: 'fake' });
  });

  it('createApp overrides apply to providers of any module', async () => {
    app = (await createTestApp({
      providers: [{ provide: ID_GENERATOR, useValue: { uuid: () => 'fixed' } }],
    })) as NestExpressApplication;
    expect(app.get<IdGenerator>(ID_GENERATOR).uuid()).toBe('fixed');
  });

  it('logs and secures parse failures and oversized bodies', async () => {
    const lines: string[] = [];
    jest.spyOn(Logger.prototype, 'log').mockImplementation((message: unknown) => {
      lines.push(String(message));
    });
    app = (await createTestApp()) as NestExpressApplication;
    const malformed = await request(app.getHttpServer())
      .post('/api/anything')
      .set('content-type', 'application/json')
      .send('{"broken":');
    expect(malformed.status).toBe(400);
    expect(malformed.body.error.code).toBe('VALIDATION_ERROR');
    expect(malformed.headers['x-frame-options']).toBe('DENY');
    const large = await request(app.getHttpServer())
      .post('/api/anything')
      .send({ filler: 'x'.repeat(20 * 1024) });
    expect(large.status).toBe(413);
    expect(large.headers['x-frame-options']).toBe('DENY');
    expect(lines.some((l) => /^POST \/api\/anything 400 \d+ms$/.test(l))).toBe(true);
    expect(lines.some((l) => /^POST \/api\/anything 413 \d+ms$/.test(l))).toBe(true);
  });

  it('logs requests rejected by origin verification', async () => {
    const lines: string[] = [];
    jest.spyOn(Logger.prototype, 'log').mockImplementation((message: unknown) => {
      lines.push(String(message));
    });
    app = (await createTestApp({
      config: { originVerifySecret: 's3cr3t' },
    })) as NestExpressApplication;
    const res = await request(app.getHttpServer()).get('/api/nope');
    expect(res.status).toBe(403);
    expect(res.headers['x-frame-options']).toBe('DENY');
    expect(lines.some((l) => /^GET \/api\/nope 403 \d+ms$/.test(l))).toBe(true);
  });

  it('serves swagger json', async () => {
    app = (await createTestApp()) as NestExpressApplication;
    const res = await request(app.getHttpServer()).get('/api/docs-json');
    expect(res.status).toBe(200);
    expect(res.body.openapi).toBeDefined();
  });

  it('documents the product response schema', async () => {
    app = (await createTestApp()) as NestExpressApplication;
    const json = await request(app.getHttpServer()).get('/api/docs-json');
    expect(Object.keys(json.body.components.schemas.ProductResponseDto.properties).sort()).toEqual([
      'description',
      'editionSize',
      'id',
      'imageUrl',
      'name',
      'priceInCents',
      'slug',
      'stock',
    ]);
  });

  it('documents the checkout response schemas', async () => {
    app = (await createTestApp()) as NestExpressApplication;
    const json = await request(app.getHttpServer()).get('/api/docs-json');
    expect(json.body.components.schemas).toHaveProperty('TransactionResponseDto');
    expect(json.body.components.schemas).toHaveProperty('QuoteResponseDto');
    expect(json.body.components.schemas).toHaveProperty('DeliveryOptionsResponseDto');
  });

  it('documents the payment routes without naming a gateway', async () => {
    app = (await createTestApp()) as NestExpressApplication;
    const json = await request(app.getHttpServer()).get('/api/docs-json');
    const paths = Object.keys(json.body.paths as Record<string, unknown>);
    expect(paths).toEqual(
      expect.arrayContaining(['/api/v1/payments/config', '/api/v1/webhooks/{provider}']),
    );
    expect(paths).not.toContain('/api/v1/payments/tokenization-key');
    const schemas = json.body.components.schemas;
    expect(Object.keys(schemas.PaymentConfigResponseDto.properties).sort()).toEqual([
      'client',
      'displayName',
      'provider',
    ]);
    expect(schemas.TransactionResponseDto.properties).toHaveProperty('gatewayTransactionId');
    expect(schemas.TransactionResponseDto.properties).not.toHaveProperty('wompiTransactionId');
    expect(JSON.stringify(json.body).toLowerCase()).not.toContain('wompi');
  });

  it('serves every route under /api/v1', async () => {
    app = (await createTestApp()) as NestExpressApplication;
    const res = await request(app.getHttpServer()).get('/api/v1/health');
    expect(res.status).toBe(200);
  });

  it('does not serve unversioned api routes', async () => {
    app = (await createTestApp()) as NestExpressApplication;
    const res = await request(app.getHttpServer()).get('/api/products');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
    expect(typeof res.body.error.message).toBe('string');
  });

  it('lists versioned paths in the swagger document and serves the ui', async () => {
    app = (await createTestApp()) as NestExpressApplication;
    const json = await request(app.getHttpServer()).get('/api/docs-json');
    expect(json.status).toBe(200);
    const paths = json.body.paths as Record<string, unknown>;
    expect(Object.keys(paths)).toContain('/api/v1/products');
    const ui = await request(app.getHttpServer()).get('/api/docs');
    expect(ui.status).toBe(200);
    expect(ui.headers['content-type']).toContain('text/html');
  });

  it('keeps origin verification on versioned routes', async () => {
    app = (await createTestApp({
      config: { originVerifySecret: 's3cr3t' },
    })) as NestExpressApplication;
    const missing = await request(app.getHttpServer()).get('/api/v1/health');
    expect(missing.status).toBe(403);
    const ok = await request(app.getHttpServer())
      .get('/api/v1/health')
      .set('x-origin-verify', 's3cr3t');
    expect(ok.status).toBe(200);
  });

  it('logs method, path, status and duration only', async () => {
    const lines: string[] = [];
    jest.spyOn(Logger.prototype, 'log').mockImplementation((message: unknown) => {
      lines.push(String(message));
    });
    app = (await createTestApp()) as NestExpressApplication;
    await request(app.getHttpServer())
      .post('/api/nope?email=a@b.co')
      .set('x-secret-header', 'hdr_value')
      .send({ cardToken: 'tok_x' });
    const line = lines.find((l) => l.includes('POST /api/nope 404'));
    expect(line).toMatch(/^POST \/api\/nope 404 \d+ms$/);
    expect(lines.join('\n')).not.toContain('a@b.co');
    expect(lines.join('\n')).not.toContain('tok_x');
    expect(lines.join('\n')).not.toContain('hdr_value');
  });

  it('a 400 from the validation pipe uses VALIDATION_ERROR', async () => {
    const moduleRef = await Test.createTestingModule({ controllers: [ProbeController] }).compile();
    app = moduleRef.createNestApplication<NestExpressApplication>({ logger: false });
    configureApp(app, loadConfig(process.env));
    await app.init();
    const res = await request(app.getHttpServer())
      .post('/api/v1/probe')
      .send({ customer: { email: 'not-an-email' }, extra: 1 });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.fields).toEqual({
      name: expect.any(String),
      'customer.email': expect.any(String),
      extra: expect.any(String),
    });
  });
});
