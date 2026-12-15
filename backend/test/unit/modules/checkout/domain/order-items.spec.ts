import { buildProduct } from '@test/support/product.factory';
import { sortByProduct, withUnitPrices } from '@/modules/checkout/domain/order-items';

describe('sortByProduct', () => {
  const items = [
    { productId: 'b2a1c3d4-0000-4000-8000-000000000002', quantity: 1, tag: 'b' },
    { productId: '0f2a1c3d-0000-4000-8000-000000000001', quantity: 2, tag: '0' },
    { productId: 'e1a2b3c4-0000-4000-8000-000000000003', quantity: 3, tag: 'e' },
  ];

  it('orders the items by productId and keeps every field', () => {
    expect(sortByProduct(items).map((item) => item.tag)).toEqual(['0', 'b', 'e']);
    expect(sortByProduct(items)[0]).toEqual(items[1]);
  });

  it('leaves the input untouched', () => {
    sortByProduct(items);
    expect(items.map((item) => item.tag)).toEqual(['b', '0', 'e']);
  });

  it('compares ids by code unit', () => {
    const mixed = [{ productId: 'a' }, { productId: 'B' }, { productId: 'a' }];
    expect(sortByProduct(mixed).map((item) => item.productId)).toEqual(['B', 'a', 'a']);
  });
});

describe('withUnitPrices', () => {
  const tinto = buildProduct({ id: 'tinto', priceInCents: 9000000 });
  const moka = buildProduct({ id: 'moka', priceInCents: 8500000 });

  it('adds the unit price of each work and keeps the order of the items', () => {
    const items = [
      { productId: 'tinto', quantity: 2 },
      { productId: 'moka', quantity: 1 },
    ];
    expect(withUnitPrices(items, [moka, tinto])).toEqual([
      { productId: 'tinto', quantity: 2, unitPriceInCents: 9000000 },
      { productId: 'moka', quantity: 1, unitPriceInCents: 8500000 },
    ]);
  });

  it('leaves out the items whose work was not found', () => {
    const items = [
      { productId: 'tinto', quantity: 1 },
      { productId: 'gone', quantity: 1 },
    ];
    expect(withUnitPrices(items, [tinto])).toEqual([
      { productId: 'tinto', quantity: 1, unitPriceInCents: 9000000 },
    ]);
  });
});
