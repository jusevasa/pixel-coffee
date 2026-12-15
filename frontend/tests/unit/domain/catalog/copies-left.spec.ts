import { aProduct } from '@tests/support/factories/product.factory';
import { expect, it } from 'vitest';
import { copiesLeftLabel } from '@/domain/catalog/copies-left';

it('says queda for one copy', () => {
  expect(copiesLeftLabel(aProduct({ name: 'Moka cohete', stock: 1 }))).toBe(
    'Moka cohete · queda 1',
  );
});

it('says quedan for several copies', () => {
  expect(copiesLeftLabel(aProduct({ name: 'Grano vueltiao', stock: 2 }))).toBe(
    'Grano vueltiao · quedan 2',
  );
});
