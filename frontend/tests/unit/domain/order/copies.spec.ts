import { expect, it } from 'vitest';
import { copiesLabel, orderNotice, workLine } from '@/domain/order/copies';

it.each([
  [[4], 10, 'copia #4 de 10'],
  [[4, 5], 10, 'copias #4 y #5 de 10'],
  [[3, 4, 5], 12, 'copias #3, #4 y #5 de 12'],
])('copiesLabel(%j, %i)', (copies, edition, text) =>
  expect(copiesLabel(copies, edition)).toBe(text),
);

it.each([
  ['Tinto espacial', [4, 5], 10, 2, 'Tinto espacial · copias #4 y #5 de 10'],
  ['Tinto espacial', [4], 10, 1, 'Tinto espacial · copia #4 de 10'],
  ['Tinto espacial', [], 10, 1, 'Tinto espacial · 1 copia'],
  ['Tinto espacial', [], 10, 2, 'Tinto espacial · 2 copias'],
])('workLine(%s, %j, %i, %i)', (name, copies, edition, quantity, text) =>
  expect(workLine({ name, copies, editionSize: edition, quantity })).toBe(text),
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
