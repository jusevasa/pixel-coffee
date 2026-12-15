import { expect, it } from 'vitest';
import { resultsCountLabel } from '@/domain/search/results-count';

it.each([
  [1, '1 obra encontrada'],
  [3, '3 obras encontradas'],
])('resultsCountLabel(%i)', (count, expected) => expect(resultsCountLabel(count)).toBe(expected));
