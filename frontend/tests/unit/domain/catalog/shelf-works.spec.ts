import { aProduct } from '@tests/support/factories/product.factory';
import { expect, it } from 'vitest';
import { shelfWorks } from '@/domain/catalog/shelf-works';

it('skips sold out works and returns at most five in order', () => {
  const stocks = [0, 4, 5, 0, 6, 7, 8, 9, 10];
  const products = stocks.map((stock, index) => aProduct({ id: `p${index}`, stock }));
  expect(shelfWorks(products).map((product) => product.id)).toEqual(['p1', 'p2', 'p4', 'p5', 'p6']);
});

it('returns fewer when the catalog is small', () => {
  expect(shelfWorks([aProduct({ stock: 0 })])).toEqual([]);
});
