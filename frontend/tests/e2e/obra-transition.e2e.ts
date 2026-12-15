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

function groupName(slug: string) {
  return `::view-transition-group(obra-${slug})`;
}

async function groupRuns(page: Page, slug: string) {
  return (await recorded(page)).filter((name) => name === groupName(slug)).length;
}

async function openLowerCard(page: Page) {
  const card = gridCards(page).last();
  const href = await card.getAttribute('href');
  const slug = String(href).replace('/obras/', '');
  await card.evaluate((element) => element.scrollIntoView({ block: 'end' }));
  const before = await scrollY(page);
  expect(before).toBeGreaterThan(0);
  await card.click();
  await expect(page).toHaveURL(new RegExp(`/obras/${slug}$`));
  return { slug, before };
}

async function expectBackAtCollection(page: Page, slug: string, before: number, url: RegExp) {
  await expect(page).toHaveURL(url);
  await expect.poll(() => groupRuns(page, slug)).toBeGreaterThanOrEqual(2);
  await expect
    .poll(async () => Math.abs((await scrollY(page)) - before), { timeout: 5_000 })
    .toBeLessThanOrEqual(SCROLL_TOLERANCE);
}

test('the card image travels to the work and back', async ({ page, request }) => {
  await loadWorks(request);
  await trackTransitions(page);
  await page.goto('/');
  const { slug, before } = await openLowerCard(page);
  await expect.poll(() => scrollY(page)).toBe(0);
  await expect.poll(() => groupRuns(page, slug)).toBeGreaterThanOrEqual(1);
  await page.getByRole('link', { name: /Colección/ }).click();
  await expectBackAtCollection(page, slug, before, /\/$/);
});

test('the browser back button brings the image back too', async ({ page, request }) => {
  await loadWorks(request);
  await trackTransitions(page);
  await page.goto('/');
  const { slug, before } = await openLowerCard(page);
  await expect.poll(() => groupRuns(page, slug)).toBeGreaterThanOrEqual(1);
  await page.goBack();
  await expectBackAtCollection(page, slug, before, /\/$/);
});

test('keeps the filters and brings the image back to its card', async ({ page, request }) => {
  await loadWorks(request);
  await trackTransitions(page);
  await page.goto('/?availability=available');
  const { slug, before } = await openLowerCard(page);
  await expect.poll(() => groupRuns(page, slug)).toBeGreaterThanOrEqual(1);
  await page.getByRole('link', { name: /Colección/ }).click();
  await expectBackAtCollection(page, slug, before, /availability=available/);
});

test('does not animate with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await trackTransitions(page);
  await page.goto('/');
  await openLowerCard(page);
  await page.getByRole('link', { name: /Colección/ }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByTestId('collection-grid')).toBeVisible();
  expect(await recorded(page)).toEqual([]);
});

test('a work opened directly links to the collection', async ({ page, request }) => {
  const [work] = await loadWorks(request);
  await page.goto(`/obras/${work.slug}`);
  await page.getByRole('link', { name: /Colección/ }).click();
  await expect(page).toHaveURL(/\/$/);
});
