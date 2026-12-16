import { expect, test } from '@playwright/test';
import {
  APPROVED_CARD,
  addToCart,
  cartButton,
  DECLINED_CARD,
  expectNoCardData,
  expectNoOverflow,
  FINAL_STATUS_TIMEOUT,
  FLOW_KEY,
  fillCard,
  goToCardStep,
  pay,
  payButton,
  pickOne,
  pickPair,
  REVIEW_TIMEOUT,
  reachReview,
  readStock,
  readStorage,
  seedCart,
  trackPayments,
} from './support';

const RESUMED_HEADING = /Pago rechazado|Procesando tu pago/;

function escaped(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

test('buys two works with an approved card and never stores card data', async ({
  page,
  request,
}) => {
  const [first, second] = await pickPair(request);
  await seedCart(page, []);
  await addToCart(page, first, 1);
  await page.getByRole('button', { name: 'Seguir comprando' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await addToCart(page, second);
  await page.getByRole('button', { name: 'Seguir comprando' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(cartButton(page)).toHaveAccessibleName('Carrito, 3 copias');
  await cartButton(page).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Continuar' }).click();
  await expect(page).toHaveURL(/\/pago$/);
  await reachReview(page, APPROVED_CARD);
  const beforePaying = await readStorage(page);
  expect(beforePaying[FLOW_KEY], 'No hay progreso guardado en localStorage').toBeDefined();
  expectNoCardData(beforePaying);
  const firstBefore = await readStock(request, first.slug);
  const secondBefore = await readStock(request, second.slug);
  await pay(page);
  await expect(page.getByRole('heading', { name: '¡Pago aprobado!' })).toBeVisible({
    timeout: FINAL_STATUS_TIMEOUT,
  });
  const items = page.getByTestId('order-item');
  await expect(items).toHaveCount(2);
  await expect(items.filter({ hasText: new RegExp(`^${escaped(first.name)} · `) })).toHaveText(
    new RegExp(`^${escaped(first.name)} · copias #\\d+ y #\\d+$`),
  );
  await expect(items.filter({ hasText: new RegExp(`^${escaped(second.name)} · `) })).toHaveText(
    new RegExp(`^${escaped(second.name)} · copia #\\d+$`),
  );
  await expect(page.getByTestId('pixel-check')).toBeVisible();
  await expect(page.getByText('Entrega estimada')).toBeVisible();
  await expect(page.getByText('De 2 a 3 días hábiles')).toBeVisible();
  await expect(page.getByTestId('order-summary')).toContainText('Tu pedido');
  expectNoCardData(await readStorage(page));
  await page.getByRole('button', { name: 'Volver a la tienda' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('[data-sonner-toast]')).toContainText(/son tuyas|es tuya/);
  await expect(cartButton(page)).toHaveAccessibleName('Carrito vacío');
  await expect.poll(() => readStock(request, first.slug)).toBe(firstBefore - 2);
  await expect.poll(() => readStock(request, second.slug)).toBe(secondBefore - 1);
  expectNoCardData(await readStorage(page));
});

test('offers another card after a decline and keeps the delivery data', async ({
  page,
  request,
}) => {
  const work = await pickOne(request);
  await seedCart(page, [{ productId: work.id, quantity: 1 }]);
  await page.goto('/pago');
  await reachReview(page, DECLINED_CARD);
  await pay(page);
  await expect(page.getByRole('heading', { name: 'Pago rechazado' })).toBeVisible({
    timeout: FINAL_STATUS_TIMEOUT,
  });
  await expect(page.getByText('No se hizo ningún cobro')).toBeVisible();
  await expect(page.getByTestId('pixel-cross')).toBeVisible();
  await expect(page.getByTestId('order-summary')).toHaveCount(0);
  await page.getByRole('button', { name: 'Intentar con otra tarjeta' }).click();
  await expect(page).toHaveURL(/\/pago$/);
  await expect(page.getByTestId('step-card')).toHaveAttribute('data-state', 'open', {
    timeout: REVIEW_TIMEOUT,
  });
  await expect(page.locator('input[autocomplete="cc-number"]')).toBeVisible();
  await expect(page.getByTestId('step-delivery')).toContainText('Calle 1 # 2-3, Bogotá');
  await page.getByRole('button', { name: 'Editar entrega' }).click();
  await expect(page.locator('input[autocomplete="name"]')).toHaveValue('Prueba Sandbox');
  await expect(page.locator('input[autocomplete="email"]')).toHaveValue('prueba@example.com');
  await expect(page.locator('input[autocomplete="tel-national"]')).toHaveValue('3001234567');
  await expect(page.getByRole('combobox', { name: 'Ciudad' })).toHaveText(/^Bogotá/);
  await expect(page.locator('input[autocomplete="address-line1"]')).toHaveValue('Calle 1 # 2-3');
});

test('resumes the order after a reload while processing', async ({ page, request }) => {
  const work = await pickOne(request);
  await seedCart(page, [{ productId: work.id, quantity: 1 }]);
  await page.goto('/pago');
  await reachReview(page, DECLINED_CARD);
  await pay(page);
  const orderUrl = page.url();
  await page.reload();
  await expect(page).toHaveURL(orderUrl);
  await expect(page.getByRole('heading', { name: RESUMED_HEADING })).toBeVisible({
    timeout: FINAL_STATUS_TIMEOUT,
  });
});

test('returns to the review step after a reload without asking for the card again', async ({
  page,
  request,
}) => {
  const work = await pickOne(request);
  const payments = trackPayments(page);
  const stockBefore = await readStock(request, work.slug);
  await seedCart(page, [{ productId: work.id, quantity: 1 }]);
  await page.goto('/pago');
  await reachReview(page, APPROVED_CARD);
  await page.reload();
  await expect(page).toHaveURL(/\/pago$/);
  await expect(payButton(page)).toBeVisible({ timeout: REVIEW_TIMEOUT });
  await expect(page.getByTestId('step-review')).toHaveAttribute('data-state', 'open');
  await expect(page.locator('input[autocomplete="cc-number"]')).not.toBeVisible();
  await expect(page.locator('input[autocomplete="cc-csc"]')).not.toBeVisible();
  const storage = await readStorage(page);
  expect(storage[FLOW_KEY], 'No hay progreso guardado en localStorage').toBeDefined();
  expectNoCardData(storage);
  expect(payments()).toBe(0);
  expect(await readStock(request, work.slug)).toBe(stockBefore);
});

test('never overflows on iPhone SE across the three steps of /pago', async ({ page, request }) => {
  const [first, second] = await pickPair(request);
  await seedCart(page, [
    { productId: first.id, quantity: 1 },
    { productId: second.id, quantity: 1 },
  ]);
  await page.goto('/pago');
  await expect(page.locator('input[autocomplete="name"]')).toBeVisible({
    timeout: REVIEW_TIMEOUT,
  });
  await expectNoOverflow(page);
  await goToCardStep(page);
  await expect(page.locator('input[autocomplete="cc-number"]')).toBeVisible();
  await expectNoOverflow(page);
  await fillCard(page, DECLINED_CARD);
  await page.getByRole('button', { name: 'Revisar pedido' }).click();
  await expect(payButton(page)).toBeVisible({ timeout: REVIEW_TIMEOUT });
  await expectNoOverflow(page);
});
