import { expect, it } from 'vitest';
import { formatCop } from '@/domain/money';

it.each([
  [9000000, '$90.000'],
  [10100000, '$101.000'],
  [300000, '$3.000'],
  [0, '$0'],
  [123456789, '$1.234.568'],
])('formatCop(%i) is %s', (cents, text) => expect(formatCop(cents)).toBe(text));
