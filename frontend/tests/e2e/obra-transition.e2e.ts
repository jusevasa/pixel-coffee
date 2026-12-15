import { expect, type Page, test } from '@playwright/test';
import { gridCards, loadWorks } from './support';

const SCROLL_TOLERANCE = 2;

declare global {
  interface Window {
    __obraAnimations: string[][];
  }
}

async function trackTransitions(page: Page) {
  await page.addInitScript(() => {
    window.__obraAnimations = [];
    const original = document.startViewTransition?.bind(document);
    if (!original) return;
    document.startViewTransition = (...args: Parameters<typeof original>) => {
      const transition = original(...args);
      transition.ready.then(
        () => {
          const names = document
            .getAnimations()
            .map((animation) => (animation.effect as KeyframeEffect | null)?.pseudoElement)
            .filter((name): name is string => typeof name === 'string');
          window.__obraAnimations.push(names);
        },
        () => {
          window.__obraAnimations.push(['skipped']);
        },
      );
      return transition;
    };
  });
}

function recorded(page: Page) {
  return page.evaluate(() => window.__obraAnimations.flat());
}

function scrollY(page: Page) {
  return page.evaluate(() => window.scrollY);
}

async function openFirstCard(page: Page) {
  const card = gridCards(page).first();
  const href = await card.getAttribute('href');
  const slug = String(href).replace('/obras/', '');
  await card.scrollIntoViewIfNeeded();
  const before = await scrollY(page);
  await card.click();
  await expect(page).toHaveURL(new RegExp(`/obras/${slug}$`));
  return { slug, before };
}

async function expectBackAtCollection(page: Page, slug: string, before: number) {
  await expect(page).toHaveURL(/\/$/);
  await expect.poll(() => recorded(page)).toContain(`::view-transition-group(obra-${slug})`);
  await expect
    .poll(async () => Math.abs((await scrollY(page)) - before), { timeout: 5_000 })
    .toBeLessThanOrEqual(SCROLL_TOLERANCE);
}

test('the card image travels to the work and back', async ({ page, request }) => {
  await loadWorks(request);
  await trackTransitions(page);
  await page.goto('/');
  const { slug, before } = await openFirstCard(page);
  expect(await scrollY(page)).toBe(0);
  await expect.poll(() => recorded(page)).toContain(`::view-transition-group(obra-${slug})`);
  await page.getByRole('link', { name: /Colección/ }).click();
  await expectBackAtCollection(page, slug, before);
});

test('the browser back button brings the image back too', async ({ page, request }) => {
  await loadWorks(request);
  await trackTransitions(page);
  await page.goto('/');
  const { slug, before } = await openFirstCard(page);
  await expect.poll(() => recorded(page)).toContain(`::view-transition-group(obra-${slug})`);
  await page.goBack();
  await expectBackAtCollection(page, slug, before);
});

test('keeps the filters when going back', async ({ page }) => {
  await page.goto('/?availability=available');
  await openFirstCard(page);
  await page.getByRole('link', { name: /Colección/ }).click();
  await expect(page).toHaveURL(/availability=available/);
});

test('does not animate with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await trackTransitions(page);
  await page.goto('/');
  const { slug } = await openFirstCard(page);
  await page.getByRole('link', { name: /Colección/ }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByTestId('collection-grid')).toBeVisible();
  expect(await recorded(page)).toEqual([]);
  expect(slug).not.toBe('');
});

test('a work opened directly links to the collection', async ({ page, request }) => {
  const [work] = await loadWorks(request);
  await page.goto(`/obras/${work.slug}`);
  await page.getByRole('link', { name: /Colección/ }).click();
  await expect(page).toHaveURL(/\/$/);
});
