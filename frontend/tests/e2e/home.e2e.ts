import { expect, test } from '@playwright/test';
import { expectNoOverflow, gridCards, loadWorks, openSearch } from './support';

const PRICE_CAP_IN_CENTS = 7_000_000;
const LOW_STOCK = 3;
const LONGEST_QUERY = 'a'.repeat(60);

test('searches from the header without accents and keeps the search after a reload', async ({
  page,
}) => {
  await page.goto('/');
  const input = await openSearch(page);
  await input.fill('colibri');
  await expect(page).toHaveURL(/[?&]q=colibri(&|$)/);
  await expect(gridCards(page)).toHaveCount(1);
  await expect(gridCards(page).first()).toContainText('Colibrí cafetero');
  await page.reload();
  await expect(gridCards(page)).toHaveCount(1);
  await expect(gridCards(page).first()).toContainText('Colibrí cafetero');
  await expect(await openSearch(page)).toHaveValue('colibri');
});

test('shows the empty state and clears the search', async ({ page, request }) => {
  const works = await loadWorks(request);
  await page.goto('/');
  const input = await openSearch(page);
  await input.fill('zzz');
  await expect(page.getByTestId('empty-results')).toContainText('No encontramos obras con «zzz»');
  await page.getByRole('button', { name: 'Limpiar búsqueda' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(gridCards(page)).toHaveCount(works.length);
});

test('filters with chips and keeps the filters in the URL', async ({ page, request }) => {
  const works = await loadWorks(request);
  const capped = works.filter((work) => work.priceInCents <= PRICE_CAP_IN_CENTS);
  const cappedAndLow = capped.filter((work) => work.stock >= 1 && work.stock <= LOW_STOCK);
  await page.goto('/');
  const filters = page.getByRole('group', { name: 'Filtros' });
  await filters.getByRole('button', { name: 'Hasta $70.000' }).click();
  await expect(page).toHaveURL(/maxPriceInCents=7000000/);
  await expect(filters.getByRole('button', { name: 'Hasta $70.000' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  if (capped.length > 0) {
    await expect(gridCards(page)).toHaveCount(capped.length);
  } else {
    await expect(page.getByTestId('empty-results')).toContainText('No hay obras con estos filtros');
  }
  await filters.getByRole('button', { name: 'Últimas copias' }).click();
  await expect(page).toHaveURL(/availability=low/);
  await expect(page).toHaveURL(/maxPriceInCents=7000000/);
  if (cappedAndLow.length > 0) {
    await expect(gridCards(page)).toHaveCount(cappedAndLow.length);
  } else {
    await expect(page.getByTestId('empty-results')).toContainText('No hay obras con estos filtros');
  }
});

test('shows the last-copies strip only for works with 1 to 3 copies', async ({ page, request }) => {
  const works = await loadWorks(request);
  const low = works.filter((work) => work.stock >= 1 && work.stock <= LOW_STOCK);
  await page.goto('/');
  await expect(page.getByTestId('home-hero')).toBeVisible();
  await expect(page.getByTestId('home-hero').getByRole('link')).toHaveCount(0);
  await expect(gridCards(page)).toHaveCount(works.length);
  const strip = page.getByTestId('last-copies');
  if (low.length === 0) {
    await expect(strip).toHaveCount(0);
    return;
  }
  await expect(strip).toBeVisible();
  await expect(strip.getByRole('link')).toHaveCount(low.length);
  for (const work of low) {
    await expect(strip.locator(`a[href="/obras/${work.slug}"]`)).toHaveCount(1);
  }
});

test('never overflows on iPhone SE on the home with the search open', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('home-hero')).toBeVisible();
  await expectNoOverflow(page);
  await openSearch(page);
  await expect(page.getByTestId('mobile-search')).toBeVisible();
  await expectNoOverflow(page);
  await page
    .getByRole('group', { name: 'Filtros' })
    .evaluate((row) => row.scrollTo({ left: row.scrollWidth }));
  await expectNoOverflow(page);
  await page.getByRole('button', { name: 'Cerrar búsqueda' }).click();
  await expect(page.getByTestId('mobile-search')).toHaveCount(0);
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.goto(`/?q=${LONGEST_QUERY}`);
  await expect(page.getByTestId('empty-results')).toContainText(
    `No encontramos obras con «${LONGEST_QUERY}»`,
  );
  await expect(page.getByTestId('empty-results')).toBeVisible();
  await expectNoOverflow(page);
});
