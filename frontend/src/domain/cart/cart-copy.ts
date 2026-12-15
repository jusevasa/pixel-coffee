import type { CartChange } from '@/domain/cart/cart-change';

export const FULL_CART_NOTICE = 'Tu carrito ya tiene 10 obras distintas';

function copiesText(count: number): string {
  return count === 1 ? `${count} copia` : `${count} copias`;
}

const SENTENCES: Record<CartChange['kind'], (change: CartChange) => string> = {
  removed: (change) => `${change.name} se agotó.`,
  reduced: (change) => `${change.name} bajó a ${copiesText(change.quantity)}.`,
};

export function describeChanges(changes: readonly CartChange[]): string | null {
  if (changes.length === 0) return null;
  const sentences = changes.map((change) => SENTENCES[change.kind](change));
  return `Ajustamos tu carrito: ${sentences.join(' ')}`;
}

export function cappedNotice(cap: number): string {
  return `Solo puedes llevar ${copiesText(cap)} de esta obra`;
}
