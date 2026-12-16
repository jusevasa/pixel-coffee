import { findShortages } from '@/modules/checkout/domain/services/stock-shortages';

describe('findShortages', () => {
  it('lists every short item and nothing else', () => {
    const items = [
      { productId: 'a', quantity: 2 },
      { productId: 'b', quantity: 3 },
      { productId: 'c', quantity: 4 },
    ];
    const stockById = new Map([
      ['a', 1],
      ['b', 3],
      ['c', 0],
    ]);
    expect(findShortages(items, stockById)).toEqual([
      { productId: 'a', requested: 2, available: 1 },
      { productId: 'c', requested: 4, available: 0 },
    ]);
  });

  it('is empty when every item fits', () => {
    expect(findShortages([{ productId: 'a', quantity: 5 }], new Map([['a', 5]]))).toEqual([]);
  });

  it('treats a product missing from the stock as having none left', () => {
    expect(findShortages([{ productId: 'gone', quantity: 1 }], new Map())).toEqual([
      { productId: 'gone', requested: 1, available: 0 },
    ]);
  });
});
