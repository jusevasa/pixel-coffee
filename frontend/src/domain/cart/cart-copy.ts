import type { CartChange } from '@/domain/cart/cart-change';
import { t } from '@/i18n';

export function fullCartNotice(): string {
  return t('domain.cart.full');
}

function copiesText(count: number): string {
  return t('domain.copies', count);
}

const SENTENCES: Record<CartChange['kind'], (change: CartChange) => string> = {
  removed: (change) => t('domain.cart.removed', { name: change.name }),
  reduced: (change) =>
    t('domain.cart.reduced', { name: change.name, copies: copiesText(change.quantity) }),
};

export function describeChanges(changes: readonly CartChange[]): string | null {
  if (changes.length === 0) return null;
  const sentences = changes.map((change) => SENTENCES[change.kind](change));
  return t('domain.cart.adjusted', { sentences: sentences.join(' ') });
}

export function cappedNotice(cap: number): string {
  return t('domain.cart.capped', { copies: copiesText(cap) });
}
