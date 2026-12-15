import { type APIRequestContext, expect, type Page, test } from '@playwright/test';
import { stockIndicator } from '@/domain/stock/stock-indicator';

const STORAGE_KEY = 'pixel-coffee:v1';
const APPROVED_CARD = '4242 4242 4242 4242';
const DECLINED_CARD = '4111 1111 1111 1111';
const SUMMARY_TIMEOUT = 30_000;
const FINAL_STATUS_TIMEOUT = 60_000;
const RESUMED_HEADING = /Pago rechazado|Procesando tu pago/;

interface StockedProduct {
  slug: string;
  name: string;
  stock: number;
  editionSize: number;
}

async function mostStocked(request: APIRequestContext): Promise<StockedProduct> {
  const response = await request.get('/api/v1/products');
  expect(response.ok(), 'No se pudo leer la colección desde la API').toBe(true);
  const products = (await response.json()) as StockedProduct[];
  expect(products.length, 'La API no devolvió ninguna obra').toBeGreaterThan(0);
  return products.reduce((best, item) => (item.stock > best.stock ? item : best));
}

async function productToBuy(request: APIRequestContext): Promise<StockedProduct> {
  const product = await mostStocked(request);
  if (product.stock <= 0) {
    throw new Error(
      'No queda stock en ninguna obra de la base local: cada corrida del E2E consume dos copias con compras aprobadas y db:seed no restablece el stock. Corre pnpm run db:reset para reiniciar la base local y vuelve a intentarlo.',
    );
  }
  return product;
}

async function readStock(request: APIRequestContext, slug: string): Promise<number> {
  const response = await request.get(`/api/v1/products/${slug}`);
  expect(response.ok(), 'No se pudo leer la obra desde la API').toBe(true);
  const product = (await response.json()) as { stock: number };
  return product.stock;
}

function productLink(page: Page, product: StockedProduct) {
  return page.locator(`a[href="/obras/${product.slug}"]`);
}

async function openProduct(page: Page, product: StockedProduct): Promise<void> {
  await page.goto('/');
  await productLink(page, product).click();
  await expect(page).toHaveURL(new RegExp(`/obras/${product.slug}$`));
  await expect(
    page.getByRole('heading', { level: 1, name: product.name, exact: true }),
  ).toBeVisible();
}

async function openDetails(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Pagar con tarjeta de crédito' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
}

async function fillCard(page: Page, number: string): Promise<void> {
  await page.locator('input[autocomplete="cc-number"]').fill(number);
  await page.locator('input[autocomplete="cc-name"]').fill('Prueba Sandbox');
  await page.locator('input[autocomplete="cc-exp"]').fill('12/29');
  await page.locator('input[autocomplete="cc-csc"]').fill('123');
  await page.getByRole('button', { name: 'Continuar a entrega' }).click();
}

async function fillDelivery(page: Page): Promise<void> {
  await page.locator('input[autocomplete="name"]').fill('Prueba Sandbox');
  await page.locator('input[autocomplete="email"]').fill('prueba@example.com');
  await page.locator('input[autocomplete="tel-national"]').fill('3001234567');
  await page.getByRole('combobox', { name: 'Ciudad' }).click();
  await page.getByRole('option', { name: 'Bogotá', exact: true }).click();
  await expect(page.getByRole('combobox', { name: 'Ciudad' })).toHaveText(/^Bogotá/);
  await page.locator('input[autocomplete="address-line1"]').fill('Calle 1 # 2-3');
  await page.getByTestId('terms-checkbox').click();
}

async function reachSummary(page: Page, product: StockedProduct, number: string): Promise<void> {
  await openProduct(page, product);
  await openDetails(page);
  await fillCard(page, number);
  await fillDelivery(page);
  await page.getByRole('button', { name: 'Ver resumen' }).click();
  await expect(page.getByTestId('summary-pay')).toBeVisible({ timeout: SUMMARY_TIMEOUT });
}

async function pay(page: Page): Promise<void> {
  const payButton = page.getByTestId('summary-pay');
  await expect(payButton).toHaveText(/^Pagar \$/);
  await payButton.click();
  await expect(page).toHaveURL(/\/pedidos\/[^/]+$/, { timeout: FINAL_STATUS_TIMEOUT });
}

async function readStoredFlow(page: Page): Promise<string | null> {
  return page.evaluate((key) => window.localStorage.getItem(key), STORAGE_KEY);
}

function collectKeys(value: unknown, keys: Set<string> = new Set()): Set<string> {
  if (Array.isArray(value)) {
    for (const item of value) collectKeys(item, keys);
  } else if (typeof value === 'object' && value !== null) {
    for (const [key, child] of Object.entries(value)) {
      keys.add(key);
      collectKeys(child, keys);
    }
  }
  return keys;
}

function expectNoCardData(raw: string | null): void {
  expect(raw, 'No hay progreso guardado en localStorage').not.toBeNull();
  const text = raw ?? '';
  expect(text).not.toContain('4242424242424242');
  expect(text).not.toContain('4242 4242 4242 4242');
  const keys = collectKeys(JSON.parse(text));
  for (const forbidden of ['number', 'cvc', 'expiry']) {
    expect(keys.has(forbidden), `La clave ${forbidden} no debería guardarse`).toBe(false);
  }
}

async function expectNoOverflow(page: Page): Promise<void> {
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width).toBeLessThanOrEqual(375);
}

test('buys a copy with an approved card and never stores card data', async ({ page, request }) => {
  const product = await productToBuy(request);
  await reachSummary(page, product, APPROVED_CARD);
  expectNoCardData(await readStoredFlow(page));
  await pay(page);
  await expect(page.getByRole('heading', { name: '¡Pago aprobado!' })).toBeVisible({
    timeout: FINAL_STATUS_TIMEOUT,
  });
  expectNoCardData(await readStoredFlow(page));
  await page.getByRole('button', { name: 'Volver a la tienda' }).click();
  await expect(page).toHaveURL(new RegExp(`/obras/${product.slug}$`));
  await expect(page.locator('[data-sonner-toast]')).toContainText('es tuya');
  const left = product.stock - 1;
  await expect.poll(() => readStock(request, product.slug)).toBe(left);
  await expect(page.locator('[data-tone]')).toHaveText(
    stockIndicator(left, product.editionSize).label,
  );
});

test('shows a decline with a declined card', async ({ page, request }) => {
  const product = await productToBuy(request);
  await reachSummary(page, product, DECLINED_CARD);
  await pay(page);
  await expect(page.getByRole('heading', { name: 'Pago rechazado' })).toBeVisible({
    timeout: FINAL_STATUS_TIMEOUT,
  });
  await expect(page.getByText('No se hizo ningún cobro')).toBeVisible();
  await page.getByRole('button', { name: 'Intentar con otra tarjeta' }).click();
  await expect(page).toHaveURL(new RegExp(`/obras/${product.slug}$`));
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('tab', { name: /1 Tarjeta/ })).toHaveAttribute(
    'data-state',
    'active',
  );
  await expect(page.locator('input[autocomplete="cc-number"]')).toBeVisible();
  await page.getByRole('tab', { name: /2 Entrega/ }).click();
  await expect(page.locator('input[autocomplete="name"]')).toHaveValue('Prueba Sandbox');
  await expect(page.locator('input[autocomplete="email"]')).toHaveValue('prueba@example.com');
  await expect(page.locator('input[autocomplete="tel-national"]')).toHaveValue('3001234567');
  await expect(page.locator('select[autocomplete="address-level2"]')).toHaveValue('BOG');
  await expect(page.locator('input[autocomplete="address-line1"]')).toHaveValue('Calle 1 # 2-3');
});

test('resumes the order after a reload while processing', async ({ page, request }) => {
  const product = await productToBuy(request);
  await reachSummary(page, product, DECLINED_CARD);
  await pay(page);
  const orderUrl = page.url();
  await page.reload();
  await expect(page).toHaveURL(orderUrl);
  await expect(page.getByRole('heading', { name: RESUMED_HEADING })).toBeVisible({
    timeout: FINAL_STATUS_TIMEOUT,
  });
});

test('never overflows on iPhone SE', async ({ page, request }) => {
  const product = await mostStocked(request);
  await page.goto('/');
  await expect(productLink(page, product)).toBeVisible();
  await expectNoOverflow(page);
  await openProduct(page, product);
  await expectNoOverflow(page);
  if (product.stock <= 0) {
    test.info().annotations.push({
      type: 'sin stock',
      description: 'No se midieron el diálogo ni el resumen porque ninguna obra tiene stock.',
    });
    return;
  }
  await openDetails(page);
  await expectNoOverflow(page);
  await page.locator('input[autocomplete="cc-number"]').fill(APPROVED_CARD);
  await page.locator('input[autocomplete="cc-name"]').fill('Prueba Sandbox');
  await page.locator('input[autocomplete="cc-exp"]').fill('12/29');
  await page.locator('input[autocomplete="cc-csc"]').fill('123');
  await page.getByRole('button', { name: 'Continuar a entrega' }).click();
  await expect(page.locator('input[autocomplete="name"]')).toBeVisible();
  await expectNoOverflow(page);
  await fillDelivery(page);
  await page.getByRole('button', { name: 'Ver resumen' }).click();
  await expect(page.getByTestId('summary-pay')).toBeVisible({ timeout: SUMMARY_TIMEOUT });
  await expectNoOverflow(page);
});
