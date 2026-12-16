import { type APIRequestContext, expect, type Locator, type Page } from '@playwright/test';

export const CART_KEY = 'pixel-coffee:cart:v1';
export const FLOW_KEY = 'pixel-coffee:flow:v2';
export const LOCALE_KEY = 'pixel-coffee:locale';
export const APPROVED_CARD = '4242 4242 4242 4242';
export const DECLINED_CARD = '4111 1111 1111 1111';
export const CARD_CVC = '987';
export const CARD_EXPIRY = '12/29';
export const REVIEW_TIMEOUT = 30_000;
export const FINAL_STATUS_TIMEOUT = 60_000;
export const PRODUCTS_TIMEOUT = 30_000;
export const MAX_WIDTH = 375;
export const COPIES_PER_RUN = 3;

export interface Work {
  id: string;
  slug: string;
  name: string;
  stock: number;
  editionSize: number;
  priceInCents: number;
}

export interface CartSeed {
  productId: string;
  quantity: number;
}

export async function loadWorks(request: APIRequestContext): Promise<Work[]> {
  let works: Work[] = [];
  await expect(async () => {
    const response = await request.get('/api/v1/products');
    expect(response.ok(), 'La API de obras aún no responde').toBe(true);
    expect(response.headers()['content-type'] ?? '').toContain('application/json');
    const body: unknown = await response.json();
    expect(Array.isArray(body) && body.length > 0, 'La API no devolvió ninguna obra').toBe(true);
    works = body as Work[];
  }).toPass({ timeout: PRODUCTS_TIMEOUT });
  return works;
}

function byStockDesc(works: Work[]): Work[] {
  return [...works].sort((a, b) => b.stock - a.stock);
}

export async function pickPair(request: APIRequestContext): Promise<[Work, Work]> {
  const [first, second] = byStockDesc(await loadWorks(request));
  if (!first || !second || first.stock < 2 || second.stock < 1) {
    throw new Error(
      `No queda stock suficiente en la base local: cada corrida del E2E consume ${COPIES_PER_RUN} copias con la compra aprobada (2 de la obra con más stock y 1 de la siguiente) y db:seed no restablece el stock. Corre pnpm run db:reset para reiniciar la base local y vuelve a intentarlo.`,
    );
  }
  return [first, second];
}

export async function pickOne(request: APIRequestContext): Promise<Work> {
  const [best] = byStockDesc(await loadWorks(request));
  if (!best || best.stock < 1) {
    throw new Error(
      'No queda stock en ninguna obra de la base local. Corre pnpm run db:reset para reiniciar la base local y vuelve a intentarlo.',
    );
  }
  return best;
}

export async function pickScarce(request: APIRequestContext): Promise<Work | null> {
  const works = await loadWorks(request);
  const scarce = works
    .filter((work) => work.stock >= 1 && work.stock < 5)
    .sort((a, b) => a.stock - b.stock);
  return scarce[0] ?? null;
}

export async function readStock(request: APIRequestContext, slug: string): Promise<number> {
  const response = await request.get(`/api/v1/products/${slug}`);
  expect(response.ok(), 'No se pudo leer la obra desde la API').toBe(true);
  const work = (await response.json()) as { stock: number };
  return work.stock;
}

export async function seedCart(page: Page, items: CartSeed[]): Promise<void> {
  await page.goto('/');
  await page.evaluate(
    ({ cartKey, flowKey, seeded }) => {
      window.localStorage.clear();
      window.localStorage.removeItem(flowKey);
      window.localStorage.setItem(
        cartKey,
        JSON.stringify({ version: 1, changedAt: new Date().toISOString(), items: seeded }),
      );
    },
    { cartKey: CART_KEY, flowKey: FLOW_KEY, seeded: items },
  );
}

export function cartButton(page: Page) {
  return page.getByRole('button', { name: /^Carrito/ });
}

export async function openWork(page: Page, work: Work): Promise<void> {
  await page.goto(`/obras/${work.slug}`);
  await expect(page.getByRole('heading', { level: 1, name: work.name, exact: true })).toBeVisible();
}

export async function addToCart(page: Page, work: Work, extraCopies = 0): Promise<void> {
  await openWork(page, work);
  for (let copy = 0; copy < extraCopies; copy += 1) {
    await page.getByRole('button', { name: 'Agregar una' }).click();
  }
  await page.getByRole('button', { name: 'Agregar al carrito' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
}

export async function fillDelivery(page: Page): Promise<void> {
  await expect(page.locator('input[autocomplete="name"]')).toBeVisible({
    timeout: REVIEW_TIMEOUT,
  });
  await page.locator('input[autocomplete="name"]').fill('Prueba Sandbox');
  await page.locator('input[autocomplete="email"]').fill('prueba@example.com');
  await page.locator('input[autocomplete="tel-national"]').fill('3001234567');
  await page.getByRole('combobox', { name: 'Ciudad' }).click();
  await page.getByRole('option', { name: 'Bogotá', exact: true }).click();
  await expect(page.getByRole('combobox', { name: 'Ciudad' })).toHaveText(/^Bogotá/);
  await page.locator('input[autocomplete="address-line1"]').fill('Calle 1 # 2-3');
}

export async function fillCard(page: Page, number: string): Promise<void> {
  await expect(page.locator('input[autocomplete="cc-number"]')).toBeVisible();
  await page.locator('input[autocomplete="cc-number"]').fill(number);
  await page.locator('input[autocomplete="cc-name"]').fill('Prueba Sandbox');
  await page.locator('input[autocomplete="cc-exp"]').fill(CARD_EXPIRY);
  await page.locator('input[autocomplete="cc-csc"]').fill(CARD_CVC);
  await page.getByTestId('terms-checkbox').click();
}

export function payButton(page: Page) {
  return page.getByRole('button', { name: /^Pagar \$/ });
}

export async function goToCardStep(page: Page): Promise<void> {
  await fillDelivery(page);
  await page.getByRole('button', { name: 'Continuar a la tarjeta' }).click();
}

export async function reachReview(page: Page, number: string): Promise<void> {
  await goToCardStep(page);
  await fillCard(page, number);
  await page.getByRole('button', { name: 'Revisar pedido' }).click();
  await expect(payButton(page)).toBeVisible({ timeout: REVIEW_TIMEOUT });
}

export async function pay(page: Page): Promise<void> {
  await payButton(page).click();
  await expect(page).toHaveURL(/\/pedidos\/[^/]+$/, { timeout: FINAL_STATUS_TIMEOUT });
}

export async function readStorage(page: Page): Promise<Record<string, string>> {
  return page.evaluate(() => {
    const entries: Record<string, string> = {};
    for (let index = 0; index < window.localStorage.length; index += 1) {
      const key = window.localStorage.key(index);
      if (key !== null) entries[key] = window.localStorage.getItem(key) ?? '';
    }
    return entries;
  });
}

interface Walked {
  keys: Set<string>;
  values: Set<string>;
}

function walk(value: unknown, found: Walked = { keys: new Set(), values: new Set() }): Walked {
  if (Array.isArray(value)) {
    for (const item of value) walk(item, found);
  } else if (typeof value === 'object' && value !== null) {
    for (const [key, child] of Object.entries(value)) {
      found.keys.add(key);
      walk(child, found);
    }
  } else if (value !== null && value !== undefined) {
    found.values.add(String(value));
  }
  return found;
}

export function expectNoCardData(storage: Record<string, string>): void {
  for (const [name, text] of Object.entries(storage)) {
    const flat = text.replaceAll(' ', '');
    for (const number of [APPROVED_CARD, DECLINED_CARD]) {
      expect(flat, `${name} guarda un número de tarjeta`).not.toContain(number.replaceAll(' ', ''));
    }
    expect(text, `${name} guarda el vencimiento`).not.toContain(CARD_EXPIRY);
    expect(text, `${name} guarda el CVC`).not.toContain(`"${CARD_CVC}"`);
    let parsed: unknown = null;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }
    const { keys, values } = walk(parsed);
    for (const forbidden of ['number', 'cvc', 'expiry']) {
      expect(keys.has(forbidden), `${name} no debería guardar la clave ${forbidden}`).toBe(false);
    }
    expect(values.has(CARD_CVC), `${name} guarda el CVC como valor`).toBe(false);
    expect(values.has(CARD_EXPIRY), `${name} guarda el vencimiento como valor`).toBe(false);
    expect(values.has('1229'), `${name} guarda el vencimiento como valor`).toBe(false);
    expect(
      values.has('12') && values.has('29'),
      `${name} guarda mes y año de vencimiento como valores`,
    ).toBe(false);
  }
}

export function trackPayments(page: Page): () => number {
  let count = 0;
  page.on('request', (request) => {
    if (request.method() === 'POST' && new URL(request.url()).pathname.endsWith('/transactions')) {
      count += 1;
    }
  });
  return () => count;
}

export async function expectNoOverflow(page: Page): Promise<void> {
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(MAX_WIDTH);
}

export async function openSearch(page: Page): Promise<Locator> {
  const bar = page.getByTestId('mobile-search');
  const mobileField = bar.getByRole('searchbox', { name: 'Buscar obra' });
  if (await bar.isVisible()) return mobileField;
  const toggle = page.getByTestId('mobile-search-toggle');
  if (await toggle.isVisible()) {
    await toggle.click();
    return mobileField;
  }
  return page.getByTestId('header-search').getByRole('searchbox', { name: 'Buscar obra' });
}

export function gridCards(page: Page): Locator {
  return page.getByTestId('collection-grid').getByRole('link');
}
