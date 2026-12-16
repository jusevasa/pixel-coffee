import { expect, it } from 'vitest';
import { copiesLabel, orderNotice, workLine } from '@/domain/order/copies';

it.each([
  [[4], 'copia #4'],
  [[24, 25], 'copias #24 y #25'],
  [[3, 4, 5], 'copias #3, #4 y #5'],
])('copiesLabel(%j)', (copies, text) => expect(copiesLabel(copies)).toBe(text));

it.each([
  ['Tinto espacial', [4, 5], 2, 'Tinto espacial · copias #4 y #5'],
  ['Tinto espacial', [4], 1, 'Tinto espacial · copia #4'],
  ['Tinto espacial', [], 1, 'Tinto espacial · 1 copia'],
  ['Tinto espacial', [], 2, 'Tinto espacial · 2 copias'],
])('workLine(%s, %j, %i)', (name, copies, quantity, text) =>
  expect(workLine({ name, copies, quantity })).toBe(text),
);

it.each([
  [[{ name: 'Tinto', copies: [4] }], 'Tinto: la copia #4 es tuya.'],
  [[{ name: 'Tinto', copies: [4, 5] }], 'Tinto: las copias #4 y #5 son tuyas.'],
  [
    [
      { name: 'Tinto', copies: [4, 5] },
      { name: 'Bruma', copies: [9] },
    ],
    'Tinto: las copias #4 y #5 son tuyas. Bruma: la copia #9 es tuya.',
  ],
  [
    [
      { name: 'Tinto', copies: [] },
      { name: 'Bruma', copies: [9] },
    ],
    'Bruma: la copia #9 es tuya.',
  ],
  [[{ name: 'Tinto', copies: [] }], null],
  [[], null],
])('orderNotice(%j)', (items, text) => expect(orderNotice(items)).toBe(text));
