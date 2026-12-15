import { aProduct } from '@tests/support/factories/product.factory';
import { expect, it } from 'vitest';
import { lastCopies } from '@/domain/catalog/last-copies';

it('keeps stock 1 to 3 in catalog order and drops 0 and 4', () => {
  const products = [0, 3, 4, 1, 2].map((stock) => aProduct({ id: `p${stock}`, stock }));
  expect(lastCopies(products).map((product) => product.stock)).toEqual([3, 1, 2]);
});
