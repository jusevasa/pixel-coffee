import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { NestExpressApplication } from '@nestjs/platform-express';
import { FakePaymentGateway } from '@test/fakes/fake-payment-gateway';
import { createTestApp } from '@test/support/test-app';
import { ownerTestDataSource, resetTestDb } from '@test/support/test-db';
import request from 'supertest';
import { seedProducts } from '@/database/seed';
import { PAYMENT_GATEWAY } from '@/modules/payments/application/ports/out/payment-gateway.port';

interface PostmanItem {
  name: string;
  event?: { listen: string; script: { exec: string[] } }[];
  request: { body?: { raw: string } };
}

const COLLECTION = join(
  __dirname,
  '..',
  '..',
  '..',
  'docs',
  'postman',
  'pixel-coffee.postman_collection.json',
);

const items = (JSON.parse(readFileSync(COLLECTION, 'utf8')) as { item: PostmanItem[] }).item;

function itemNamed(name: string): PostmanItem {
  const found = items.find((item) => item.name === name);
  if (!found) throw new Error(`Postman item ${name} is missing`);
  return found;
}

function testScript(name: string): string {
  const test = itemNamed(name).event?.find((event) => event.listen === 'test');
  return test?.script.exec.join('\n') ?? '';
}

function bodyOf(name: string, variables: Record<string, string>): Record<string, unknown> {
  const raw = itemNamed(name).request.body?.raw ?? '{}';
  const filled = raw.replaceAll(/\{\{(\w+)\}\}/g, (_match, key: string) => variables[key] ?? '');
  return JSON.parse(filled) as Record<string, unknown>;
}

describe('Postman collection', () => {
  let app: NestExpressApplication;
  let variables: Record<string, string>;

  beforeEach(async () => {
    await resetTestDb();
    const owner = await ownerTestDataSource();
    await seedProducts(owner);
    await owner.destroy();
    app = (await createTestApp({
      providers: [{ provide: PAYMENT_GATEWAY, useValue: new FakePaymentGateway() }],
    })) as NestExpressApplication;
    const product = await request(app.getHttpServer()).get('/api/v1/products/tinto-espacial');
    variables = {
      productId: product.body.id,
      cardToken: 'tok_test_12345678',
      acceptanceToken: 'aaaa.bbbb.cccc',
      personalAuthToken: 'aaaa.bbbb.cccc',
    };
  });

  afterEach(async () => {
    await app.close();
  });

  it('sends a Quote body the API accepts, with the works under items', async () => {
    const body = bodyOf('Quote', variables);
    expect(body.items).toEqual([{ productId: variables.productId, quantity: 1 }]);
    const res = await request(app.getHttpServer()).post('/api/v1/transactions/quote').send(body);
    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(1);
  });

  it('sends a Create transaction body the API accepts, with the works under items', async () => {
    const body = bodyOf('Create transaction', variables);
    expect(body.items).toEqual([{ productId: variables.productId, quantity: 1 }]);
    const res = await request(app.getHttpServer())
      .post('/api/v1/transactions')
      .set('Idempotency-Key', randomUUID())
      .send(body);
    expect(res.status).toBe(201);
    expect(res.body.items[0].product.id).toBe(variables.productId);
  });

  it('checks the items of each response instead of the single-work fields', () => {
    for (const name of ['Quote', 'Create transaction', 'Get transaction']) {
      const script = testScript(name);
      expect(script).toContain('body.items');
      expect(script).not.toMatch(
        /body\.(productId|product|quantity|unitPriceInCents|available|assignedCopies)\b/,
      );
    }
  });
});
