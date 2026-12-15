import { expect, it } from 'vitest';
import { quoteKey } from '@/domain/checkout/quote-key';

const first = { productId: 'p1', quantity: 2 };
const second = { productId: 'p2', quantity: 1 };

it('quoteKey does not depend on the item order', () => {
  expect(quoteKey([first, second], 'BOG')).toBe(quoteKey([second, first], 'BOG'));
});

it('quoteKey changes with the city, a quantity or a work', () => {
  const base = quoteKey([first, second], 'BOG');
  expect(quoteKey([first, second], 'MDE')).not.toBe(base);
  expect(quoteKey([{ ...first, quantity: 3 }, second], 'BOG')).not.toBe(base);
  expect(quoteKey([first], 'BOG')).not.toBe(base);
  expect(quoteKey([first, { productId: 'p3', quantity: 1 }], 'BOG')).not.toBe(base);
});

it('quoteKey does not mutate the items it receives', () => {
  const items = [second, first];
  quoteKey(items, 'BOG');
  expect(items).toEqual([second, first]);
});

it('quoteKey keeps ids that contain separators apart', () => {
  expect(quoteKey([{ productId: 'a:1', quantity: 1 }], 'BOG')).not.toBe(
    quoteKey([{ productId: 'a', quantity: 11 }], 'BOG'),
  );
});
