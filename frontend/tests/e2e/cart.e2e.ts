import { expect, test } from '@playwright/test';
import {
  addToCart,
  cartButton,
  expectNoOverflow,
  goToCardStep,
  pickOne,
  pickPair,
  pickScarce,
  readStock,
  seedCart,
} from './support';

test('adds a work from its page, opens the cart sheet and goes on to pay', async ({
  page,
  request,
}) => {
  const work = await pickOne(request);
  await seedCart(page, []);
  await page.goto('/');
  await expect(cartButton(page)).toHaveAccessibleName('Carrito vacío');
  await addToCart(page, work);
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByText('Tu carrito', { exact: true })).toBeVisible();
  await expect(sheet).toContainText(work.name);
  await sheet.getByRole('button', { name: 'Seguir comprando' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(cartButton(page)).toHaveAccessibleName('Carrito, 1 copia');
  await cartButton(page).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Continuar' }).click();
  await expect(page).toHaveURL(/\/pago$/);
  await expect(cartButton(page)).toHaveCount(0);
});

test('lowers a stale cart on /pago and tells the buyer', async ({ page, request }) => {
  const scarce = await pickScarce(request);
  test.skip(
    scarce === null,
    'Ninguna obra tiene entre 1 y 4 copias: no se puede sembrar un carrito con cantidad mayor al stock dentro del límite de 5.',
  );
  if (scarce === null) return;
  const stock = await readStock(request, scarce.slug);
  test.skip(stock < 1 || stock > 4, 'El stock de la obra cambió y ya no cabe en el límite de 5.');
  await seedCart(page, [{ productId: scarce.id, quantity: stock + 1 }]);
  await page.goto('/pago');
  const copies = stock === 1 ? '1 copia' : `${stock} copias`;
  await expect(page.locator('[data-sonner-toast]')).toContainText(
    `Ajustamos tu carrito: ${scarce.name} bajó a ${copies}.`,
    { timeout: 30_000 },
  );
  await expect(page.getByTestId('order-summary')).toContainText(`${scarce.name} × ${stock}`);
});

test('never overflows on iPhone SE with the cart sheet open', async ({ page, request }) => {
  const [first, second] = await pickPair(request);
  await seedCart(page, []);
  await page.goto('/');
  await cartButton(page).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expectNoOverflow(page);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await seedCart(page, [
    { productId: first.id, quantity: 2 },
    { productId: second.id, quantity: 1 },
  ]);
  await page.goto('/');
  await cartButton(page).click();
  await expect(page.getByRole('dialog')).toContainText(first.name);
  await expect(page.getByRole('dialog')).toContainText(second.name);
  await expectNoOverflow(page);
});

test('the installments list stays short and never covers its field', async ({ page, request }) => {
  const work = await pickOne(request);
  await seedCart(page, [{ productId: work.id, quantity: 1 }]);
  await page.goto('/pago');
  await goToCardStep(page);
  const trigger = page.getByRole('combobox', { name: 'Cuotas' });
  await trigger.scrollIntoViewIfNeeded();
  const triggerBox = await trigger.boundingBox();
  await trigger.click();
  const list = page.getByRole('listbox');
  await expect(list).toBeVisible();
  const listBox = await list.boundingBox();
  expect(listBox).not.toBeNull();
  expect(triggerBox).not.toBeNull();
  if (!listBox || !triggerBox) return;
  expect(listBox.height).toBeLessThanOrEqual(240);
  const below = listBox.y >= triggerBox.y + triggerBox.height - 1;
  const above = listBox.y + listBox.height <= triggerBox.y + 1;
  expect(below || above).toBe(true);
});
