import { randomUUID } from 'node:crypto';
import { loadConfig } from '@/config/load-config';
import { loadDotEnv } from '@/config/load-dot-env';
import { stripTrailingSlashes } from '@/shared/url';

const DEFAULT_API_URL = 'http://localhost:3000/api/v1';
const REQUIRED_STOCK = 2;
const POLL_INTERVAL_IN_MS = 2_000;
const POLL_TIMEOUT_IN_MS = 60_000;
const APPROVED_CARD = '4242424242424242';
const DECLINED_CARD = '4111111111111111';

type Json = Record<string, unknown>;

interface Reply {
  status: number;
  body: Json;
  raw: unknown;
}

interface Settings {
  apiUrl: string;
  wompiUrl: string;
  wompiPublicKey: string;
  originVerifySecret: string | null;
}

interface CardToken {
  token: string;
  brand: string;
  last4: string;
}

interface Candidate {
  id: string;
  slug: string;
  stock: number;
}

interface Acceptance {
  acceptanceToken: string;
  personalAuthToken: string;
}

interface Outcome {
  status: string;
  statusMessage: string | null;
  copies: number[];
  stock: number | null;
  reference: string;
}

const failures: string[] = [];

function isJson(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function field(source: unknown, name: string): unknown {
  return isJson(source) ? source[name] : undefined;
}

function text(value: unknown): string | null {
  return typeof value === 'string' && value !== '' ? value : null;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function expect(label: string, condition: boolean, detail: string): void {
  if (condition) return;
  failures.push(`${label}: ${detail}`);
}

async function send(
  url: string,
  method: 'GET' | 'POST',
  headers: Record<string, string>,
  body?: Json,
): Promise<Reply> {
  const response = await fetch(url, {
    method,
    headers: body === undefined ? headers : { ...headers, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const parsed: unknown = await response.json().catch(() => ({}));
  return { status: response.status, body: isJson(parsed) ? parsed : {}, raw: parsed };
}

function api(settings: Settings, method: 'GET' | 'POST', path: string, extra: Json = {}) {
  const headers: Record<string, string> = {};
  if (settings.originVerifySecret !== null)
    headers['X-Origin-Verify'] = settings.originVerifySecret;
  for (const [name, value] of Object.entries(extra)) {
    if (name !== 'body' && typeof value === 'string') headers[name] = value;
  }
  const body = isJson(extra.body) ? extra.body : undefined;
  return send(`${settings.apiUrl}${path}`, method, headers, body);
}

function describeError(reply: Reply): string {
  const error = field(reply.body, 'error');
  const code = text(field(error, 'code')) ?? 'unknown';
  const message = text(field(error, 'message')) ?? 'no message';
  return `HTTP ${reply.status} ${code}: ${message}`;
}

async function tokenize(settings: Settings, number: string): Promise<CardToken | null> {
  const reply = await send(
    `${settings.wompiUrl}/tokens/cards`,
    'POST',
    { Authorization: `Bearer ${settings.wompiPublicKey}` },
    {
      number,
      cvc: '123',
      exp_month: '12',
      exp_year: '29',
      card_holder: 'Prueba Sandbox',
    },
  );
  const data = field(reply.body, 'data');
  const token = text(field(data, 'id'));
  if (reply.status >= 300 || token === null) {
    console.log(`  tokenization failed: HTTP ${reply.status}`);
    return null;
  }
  return {
    token,
    brand: text(field(data, 'brand')) ?? 'VISA',
    last4: text(field(data, 'last_four')) ?? number.slice(-4),
  };
}

async function readStock(settings: Settings, slug: string): Promise<number | null> {
  const reply = await api(settings, 'GET', `/products/${slug}`);
  const stock = field(reply.body, 'stock');
  return reply.status === 200 && typeof stock === 'number' ? stock : null;
}

function toCandidate(value: unknown): Candidate | null {
  const id = text(field(value, 'id'));
  const slug = text(field(value, 'slug'));
  const stock = field(value, 'stock');
  return id !== null && slug !== null && typeof stock === 'number' ? { id, slug, stock } : null;
}

async function pickProduct(settings: Settings): Promise<Candidate | null> {
  const reply = await api(settings, 'GET', '/products');
  const items = reply.raw;
  if (reply.status !== 200 || !Array.isArray(items)) {
    console.log(`product listing failed: ${describeError(reply)}`);
    return null;
  }
  const candidates = items.map(toCandidate).filter((item): item is Candidate => item !== null);
  return candidates.find((item) => item.stock >= REQUIRED_STOCK) ?? null;
}

async function readAcceptance(settings: Settings): Promise<Acceptance | null> {
  const reply = await api(settings, 'GET', '/payments/acceptance-tokens');
  const acceptanceToken = text(field(reply.body, 'acceptanceToken'));
  const personalAuthToken = text(field(reply.body, 'personalAuthToken'));
  if (reply.status !== 200 || acceptanceToken === null || personalAuthToken === null) {
    console.log(`  acceptance tokens failed: ${describeError(reply)}`);
    return null;
  }
  return { acceptanceToken, personalAuthToken };
}

function toOutcome(body: Json): Outcome {
  const copies = field(body, 'assignedCopies');
  const stock = field(field(body, 'product'), 'stock');
  return {
    status: text(field(body, 'status')) ?? 'UNKNOWN',
    statusMessage: text(field(body, 'statusMessage')),
    copies: Array.isArray(copies) ? copies.filter((c): c is number => typeof c === 'number') : [],
    stock: typeof stock === 'number' ? stock : null,
    reference: text(field(body, 'reference')) ?? 'unknown',
  };
}

async function poll(settings: Settings, id: string): Promise<Outcome | null> {
  const deadline = Date.now() + POLL_TIMEOUT_IN_MS;
  while (Date.now() < deadline) {
    const reply = await api(settings, 'GET', `/transactions/${id}`);
    if (reply.status !== 200) {
      console.log(`  polling failed: ${describeError(reply)}`);
      return null;
    }
    const outcome = toOutcome(reply.body);
    if (outcome.status !== 'PENDING') return outcome;
    await wait(POLL_INTERVAL_IN_MS);
  }
  console.log('  polling timed out after 60 s with the transaction still PENDING');
  return null;
}

async function purchase(
  settings: Settings,
  productId: string,
  card: CardToken,
): Promise<Outcome | null> {
  const acceptance = await readAcceptance(settings);
  if (acceptance === null) return null;
  const reply = await api(settings, 'POST', '/transactions', {
    'Idempotency-Key': randomUUID(),
    body: {
      productId,
      quantity: 1,
      customer: { email: 'sandbox@example.com', fullName: 'Prueba Sandbox', phone: '3001234567' },
      delivery: { cityCode: 'BOG', addressLine: 'Calle 1 # 2-3', addressDetail: 'Apto 401' },
      payment: {
        cardToken: card.token,
        installments: 1,
        brand: card.brand,
        last4: card.last4,
        acceptanceToken: acceptance.acceptanceToken,
        personalAuthToken: acceptance.personalAuthToken,
      },
    },
  });
  const id = text(field(reply.body, 'id'));
  if (reply.status !== 201 || id === null) {
    console.log(`  create failed: ${describeError(reply)}`);
    return null;
  }
  const created = toOutcome(reply.body);
  console.log(`  created ${created.reference} (${created.status})`);
  return created.status === 'PENDING' ? poll(settings, id) : created;
}

function reportError(outcome: Outcome): void {
  if (outcome.status !== 'ERROR') return;
  console.log(`  ERROR status message: ${outcome.statusMessage ?? 'none'}`);
  console.log('  the adapter detailed error is in the API server log');
}

async function runApproved(
  settings: Settings,
  product: Candidate,
  stockBefore: number,
): Promise<void> {
  console.log('approved flow');
  const card = await tokenize(settings, APPROVED_CARD);
  if (card === null) return expect('approved', false, 'card tokenization failed');
  const outcome = await purchase(settings, product.id, card);
  if (outcome === null) return expect('approved', false, 'no final outcome');
  reportError(outcome);
  const stockAfter = await readStock(settings, product.slug);
  expect('approved', outcome.status === 'APPROVED', `status was ${outcome.status}`);
  expect('approved', outcome.copies.length === 1, `copies were [${outcome.copies.join(', ')}]`);
  expect('approved', stockAfter === stockBefore - 1, `stock ${stockBefore} -> ${stockAfter}`);
  if (failures.length === 0) {
    console.log(`approved: ok (copy #${outcome.copies[0]}, stock ${stockBefore} -> ${stockAfter})`);
  }
}

async function runDeclined(settings: Settings, product: Candidate): Promise<void> {
  console.log('declined flow');
  const stockBefore = await readStock(settings, product.slug);
  const card = await tokenize(settings, DECLINED_CARD);
  if (card === null) return expect('declined', false, 'card tokenization failed');
  const outcome = await purchase(settings, product.id, card);
  if (outcome === null) return expect('declined', false, 'no final outcome');
  reportError(outcome);
  const stockAfter = await readStock(settings, product.slug);
  const before = failures.length;
  expect('declined', outcome.status === 'DECLINED', `status was ${outcome.status}`);
  expect('declined', outcome.copies.length === 0, `copies were [${outcome.copies.join(', ')}]`);
  expect(
    'declined',
    stockBefore !== null && stockAfter === stockBefore,
    `stock ${stockBefore} -> ${stockAfter}`,
  );
  if (failures.length === before) console.log(`declined: ok (stock restored at ${stockAfter})`);
}

async function main(): Promise<void> {
  loadDotEnv();
  const config = loadConfig(process.env);
  const settings: Settings = {
    apiUrl: stripTrailingSlashes(process.env.SANDBOX_API_URL?.trim() || DEFAULT_API_URL),
    wompiUrl: stripTrailingSlashes(config.wompi.apiUrl),
    wompiPublicKey: config.wompi.publicKey,
    originVerifySecret: config.originVerifySecret,
  };
  console.log(`api: ${settings.apiUrl}`);

  const product = await pickProduct(settings);
  if (product === null) {
    console.log(
      `no hay ningún producto con al menos ${REQUIRED_STOCK} unidades de stock para correr los flujos`,
    );
    process.exitCode = 1;
    return;
  }
  console.log(`product ${product.slug}: stock ${product.stock}`);

  await runApproved(settings, product, product.stock);
  await runDeclined(settings, product);

  if (failures.length > 0) {
    console.log('failed expectations:');
    for (const failure of failures) console.log(`  - ${failure}`);
    process.exitCode = 1;
  }
}

main().catch((error: unknown) => {
  console.log(`sandbox e2e aborted: ${error instanceof Error ? error.message : 'unknown error'}`);
  process.exitCode = 1;
});
