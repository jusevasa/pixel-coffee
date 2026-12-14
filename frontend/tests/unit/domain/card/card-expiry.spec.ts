import { expect, it } from 'vitest';
import { formatExpiry, isExpired, parseExpiry } from '@/domain/card/card-expiry';

it.each([
  ['08/24', { month: 8, year: 2024 }],
  ['12/2029', { month: 12, year: 2029 }],
  ['0829', { month: 8, year: 2029 }],
  ['1/29', null],
  ['13/29', null],
  ['00/29', null],
  ['', null],
])('parseExpiry(%s)', (raw, parsed) => expect(parseExpiry(raw)).toEqual(parsed));

it('isExpired treats the current month as valid', () => {
  const now = new Date(2026, 11, 31, 23, 59);
  expect(isExpired({ month: 12, year: 2026 }, now)).toBe(false);
  expect(isExpired({ month: 11, year: 2026 }, now)).toBe(true);
  expect(isExpired({ month: 1, year: 2027 }, now)).toBe(false);
});

it('formatExpiry inserts the slash after the month and lets the user delete it', () => {
  expect(formatExpiry('0', '')).toBe('0');
  expect(formatExpiry('08', '0')).toBe('08/');
  expect(formatExpiry('08', '08/')).toBe('08');
  expect(formatExpiry('0825', '08/2')).toBe('08/25');
  expect(formatExpiry('08/2a5x9', '08/')).toBe('08/25');
  expect(formatExpiry('', '0')).toBe('');
  expect(formatExpiry('08/2027', '')).toBe('08/27');
  expect(formatExpiry('082027', '')).toBe('08/27');
});
