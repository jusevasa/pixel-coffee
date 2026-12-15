import { aProduct } from '@tests/support/factories/product.factory';
import { describe, expect, it } from 'vitest';
import { adjustToStock, applyShortages } from '@/domain/cart/cart-adjustment';

const tinto = aProduct({ id: 'a', name: 'Tinto espacial', stock: 0 });
const moka = aProduct({ id: 'b', name: 'Moka cohete', stock: 2 });
const aurora = aProduct({ id: 'c', name: 'Aurora', stock: 5 });

describe('adjustToStock', () => {
  it('removes sold-out works, lowers quantities above stock and keeps the rest', () => {
    const result = adjustToStock(
      [
        { productId: 'a', quantity: 1 },
        { productId: 'b', quantity: 4 },
        { productId: 'c', quantity: 2 },
      ],
      [tinto, moka, aurora],
    );
    expect(result.items).toEqual([
      { productId: 'b', quantity: 2 },
      { productId: 'c', quantity: 2 },
    ]);
    expect(result.changes).toEqual([
      { name: 'Tinto espacial', kind: 'removed', quantity: 0 },
      { name: 'Moka cohete', kind: 'reduced', quantity: 2 },
    ]);
  });

  it('removes works missing from the catalog as an unnamed change', () => {
    const result = adjustToStock([{ productId: 'zzz', quantity: 1 }], [aurora]);
    expect(result).toEqual({
      items: [],
      changes: [{ name: 'Una obra', kind: 'removed', quantity: 0 }],
    });
  });
});

describe('applyShortages', () => {
  it('sets the available quantity and removes the zeros', () => {
    const result = applyShortages(
      [
        { productId: 'a', quantity: 2 },
        { productId: 'b', quantity: 4 },
        { productId: 'c', quantity: 1 },
      ],
      [
        { productId: 'a', requested: 2, available: 0 },
        { productId: 'b', requested: 4, available: 3 },
      ],
      [tinto, moka, aurora],
    );
    expect(result.items).toEqual([
      { productId: 'b', quantity: 3 },
      { productId: 'c', quantity: 1 },
    ]);
    expect(result.changes).toEqual([
      { name: 'Tinto espacial', kind: 'removed', quantity: 0 },
      { name: 'Moka cohete', kind: 'reduced', quantity: 3 },
    ]);
  });

  it('keeps an unknown item without a shortage', () => {
    const result = applyShortages([{ productId: 'zzz', quantity: 1 }], [], []);
    expect(result).toEqual({ items: [{ productId: 'zzz', quantity: 1 }], changes: [] });
  });

  it('drops an unknown item whose shortage has nothing available', () => {
    const result = applyShortages(
      [{ productId: 'zzz', quantity: 1 }],
      [{ productId: 'zzz', requested: 1, available: 0 }],
      [],
    );
    expect(result).toEqual({
      items: [],
      changes: [{ name: 'Una obra', kind: 'removed', quantity: 0 }],
    });
  });
});
