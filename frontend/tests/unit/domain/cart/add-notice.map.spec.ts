import { expect, it } from 'vitest';
import { ADD_NOTICE } from '@/domain/cart/add-notice.map';

it('ADD_NOTICE says nothing for an added work and explains a capped or full cart', () => {
  expect(ADD_NOTICE.added(5)).toBeNull();
  expect(ADD_NOTICE.capped(1)).toBe('Solo puedes llevar 1 copia de esta obra');
  expect(ADD_NOTICE.capped(5)).toBe('Solo puedes llevar 5 copias de esta obra');
  expect(ADD_NOTICE.full(5)).toBe('Tu carrito ya tiene 10 obras distintas');
});
