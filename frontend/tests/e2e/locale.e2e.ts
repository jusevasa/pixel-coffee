import { expect, type Page, test } from '@playwright/test';
import { expectNoOverflow, LOCALE_KEY, openWork, pickOne, seedCart } from './support';

function switchTo(page: Page, language: 'English' | 'Español') {
  return page
    .getByRole('group', { name: /^(Idioma|Language)$/ })
    .getByRole('button', { name: language })
    .click();
}

function ogLocale(page: Page) {
  return page.locator('meta[property="og:locale"]').getAttribute('content');
}

test('switches the shop to English from the header and remembers it', async ({ page, request }) => {
  const work = await pickOne(request);
  await seedCart(page, []);
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Café en píxeles, para tu pared',
  );
  await switchTo(page, 'English');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Coffee in pixels, for your wall',
  );
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect.poll(() => ogLocale(page)).toBe('en_US');
  expect(await page.evaluate((key) => localStorage.getItem(key), LOCALE_KEY)).toBe('en');

  await openWork(page, work);
  await page.getByRole('button', { name: 'Add to cart' }).click();
  await expect(page.getByRole('dialog')).toContainText('Your cart');
  await page.getByRole('dialog').getByRole('button', { name: 'Keep shopping' }).click();
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: work.name, exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add to cart' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Cart, 1 copy$/ })).toBeVisible();
});

test('keeps what was typed in the delivery form when switching language on /pago', async ({
  page,
  request,
}) => {
  const work = await pickOne(request);
  await seedCart(page, [{ productId: work.id, quantity: 1 }]);
  await page.goto('/pago');
  const name = page.locator('input[autocomplete="name"]');
  await expect(name).toBeVisible({ timeout: 30_000 });
  await name.fill('Prueba Sandbox');
  await switchTo(page, 'English');
  await expect(page.getByText('Full name')).toBeVisible();
  await expect(name).toHaveValue('Prueba Sandbox');
  await switchTo(page, 'Español');
  await expect(page.getByText('Nombre completo')).toBeVisible();
  await expect(name).toHaveValue('Prueba Sandbox');
});

test('never overflows on iPhone SE in English', async ({ page, request }) => {
  const work = await pickOne(request);
  await seedCart(page, [{ productId: work.id, quantity: 1 }]);
  await page.evaluate((key) => localStorage.setItem(key, 'en'), LOCALE_KEY);
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expectNoOverflow(page);
  await openWork(page, work);
  await expectNoOverflow(page);
  await page.goto('/pago');
  await expect(page.locator('input[autocomplete="name"]')).toBeVisible({ timeout: 30_000 });
  await expectNoOverflow(page);
});

test.describe('with an English browser', () => {
  test.use({ locale: 'en-US' });

  test('opens in English when nothing is stored', async ({ page }) => {
    await seedCart(page, []);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Coffee in pixels, for your wall',
    );
  });
});

test.describe('with a Spanish browser', () => {
  test.use({ locale: 'es-CO' });

  test('opens in Spanish when nothing is stored', async ({ page }) => {
    await seedCart(page, []);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', 'es');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Café en píxeles, para tu pared',
    );
  });
});
