import { expect, it } from 'vitest';
import { stockIndicator } from '@/domain/stock/stock-indicator';

it.each([
  [7, 10, { filled: 7, total: 10, tone: 'normal', label: 'Quedan 7 de 10' }],
  [73, 100, { filled: 7, total: 10, tone: 'normal', label: 'Quedan 73 de 100' }],
  [1, 100, { filled: 1, total: 10, tone: 'low', label: '¡Últimas 1!' }],
  [2, 25, { filled: 1, total: 10, tone: 'low', label: '¡Últimas 2!' }],
  [3, 10, { filled: 3, total: 10, tone: 'low', label: '¡Últimas 3!' }],
  [0, 25, { filled: 0, total: 10, tone: 'soldOut', label: 'Agotada' }],
  [4, 6, { filled: 4, total: 6, tone: 'normal', label: 'Quedan 4 de 6' }],
])('stockIndicator(%i, %i)', (stock, edition, expected) =>
  expect(stockIndicator(stock, edition)).toEqual(expected),
);
