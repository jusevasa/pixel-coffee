import { expect, it } from 'vitest';
import { normalizePhone } from '@/domain/delivery/phone';

it.each([
  ['300 123 4567', '3001234567'],
  ['+57 300 123 4567', '3001234567'],
  ['(300) 123-4567', '3001234567'],
])('normalizePhone(%s)', (raw, digits) => expect(normalizePhone(raw)).toBe(digits));
