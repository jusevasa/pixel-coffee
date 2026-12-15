import { describe, expect, it } from 'vitest';
import { cappedNotice, describeChanges, FULL_CART_NOTICE } from '@/domain/cart/cart-copy';

describe('cart copy', () => {
  it('describes removals and reductions in cart order', () => {
    expect(
      describeChanges([
        { name: 'Tinto espacial', kind: 'removed', quantity: 0 },
        { name: 'Moka cohete', kind: 'reduced', quantity: 2 },
        { name: 'Aurora', kind: 'reduced', quantity: 1 },
      ]),
    ).toBe(
      'Ajustamos tu carrito: Tinto espacial se agotó. Moka cohete bajó a 2 copias. Aurora bajó a 1 copia.',
    );
  });

  it('returns null without changes', () => {
    expect(describeChanges([])).toBeNull();
  });

  it('words the capped notice in singular and plural', () => {
    expect(cappedNotice(1)).toBe('Solo puedes llevar 1 copia de esta obra');
    expect(cappedNotice(5)).toBe('Solo puedes llevar 5 copias de esta obra');
  });

  it('exposes the full cart notice', () => {
    expect(FULL_CART_NOTICE).toBe('Tu carrito ya tiene 10 obras distintas');
  });
});
