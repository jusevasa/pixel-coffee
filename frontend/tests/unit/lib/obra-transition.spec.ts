import { describe, expect, it } from 'vitest';
import { createMemoryHistory, type RouteLocationNormalized, START_LOCATION } from 'vue-router';
import { isObraNavigation, isResultNavigation, obraTransitionStyle } from '@/lib/obra-transition';
import { createAppRouter } from '@/router';

describe('obraTransitionStyle', () => {
  it('names the transition after the work', () => {
    expect(obraTransitionStyle('tinto-espacial')).toBe(
      'view-transition-name: obra-tinto-espacial; view-transition-class: obra',
    );
  });
});

describe('isObraNavigation', () => {
  const router = createAppRouter(createMemoryHistory());
  const at = (path: string) => router.resolve(path) as RouteLocationNormalized;

  it.each([
    ['/', '/obras/x', true],
    ['/obras/x', '/', true],
    ['/obras/x', '/?q=gato', true],
    ['/', '/?q=gato', false],
    ['/', '/pago', false],
    ['/obras/x', '/pago', false],
  ])('from %s to %s is %s', (from, to, expected) => {
    expect(isObraNavigation(at(to), at(from))).toBe(expected);
  });

  it('ignores the initial navigation', () => {
    expect(isObraNavigation(at('/obras/x'), START_LOCATION)).toBe(false);
  });
});

describe('isResultNavigation', () => {
  const router = createAppRouter(createMemoryHistory());
  const at = (path: string) => router.resolve(path) as RouteLocationNormalized;

  it.each([
    ['/pago', '/pedidos/t1', true],
    ['/pedidos/t1', '/', false],
    ['/', '/pago', false],
    ['/obras/x', '/pedidos/t1', false],
  ])('from %s to %s is %s', (from, to, expected) => {
    expect(isResultNavigation(at(to), at(from))).toBe(expected);
  });
});
