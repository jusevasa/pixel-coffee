import type { RouteLocationNormalized } from 'vue-router';

export const OBRA_TRANSITION_CLASS = 'obra';

export function obraTransitionStyle(slug: string): string {
  return `view-transition-name: obra-${slug}; view-transition-class: ${OBRA_TRANSITION_CLASS}`;
}

export function isObraNavigation(
  to: RouteLocationNormalized,
  from: RouteLocationNormalized,
): boolean {
  if (from.matched.length === 0) return false;
  const toProduct = to.name === 'product' && from.name === 'collection';
  const toCollection = to.name === 'collection' && from.name === 'product';
  return toProduct || toCollection;
}

export function isResultNavigation(
  to: RouteLocationNormalized,
  from: RouteLocationNormalized,
): boolean {
  return from.name === 'pay' && to.name === 'order';
}
