import { expect, it } from 'vitest';
import {
  detectBrand,
  formatCardNumber,
  luhnValid,
  normalizeCardNumber,
} from '@/domain/card/card-number';

it('normalizeCardNumber strips spaces and dashes', () =>
  expect(normalizeCardNumber(' 4242-4242 4242 4242 ')).toBe('4242424242424242'));

it.each([
  ['4242424242424242', true],
  ['4111111111111111', true],
  ['4242424242424241', false],
  ['', false],
])('luhnValid(%s)', (n, ok) => expect(luhnValid(n)).toBe(ok));

it.each([
  ['4', 'VISA'],
  ['4242', 'VISA'],
  ['51', 'MASTERCARD'],
  ['55', 'MASTERCARD'],
  ['2221', 'MASTERCARD'],
  ['2720', 'MASTERCARD'],
  ['2220', null],
  ['2721', null],
  ['2', null],
  ['22', null],
  ['5', null],
  ['56', null],
  ['34', null],
  ['', null],
])('detectBrand(%s)', (n, brand) => expect(detectBrand(n)).toBe(brand));

it('formatCardNumber groups by four and caps at 16 digits', () =>
  expect(formatCardNumber('42424242424242429999')).toBe('4242 4242 4242 4242'));
