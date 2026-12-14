import { expect, it } from 'vitest';
import {
  detectBrand,
  formatCardNumber,
  formatExpiry,
  isExpired,
  luhnValid,
  normalizeCardNumber,
  parseExpiry,
  validateCard,
} from '@/domain/card';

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

it('validateCard reports each field in Spanish', () => {
  const now = new Date(2026, 11, 13);
  expect(
    validateCard(
      { number: '4242 4242 4242 4241', holder: '', expiry: '08/24', cvc: '12', installments: 0 },
      now,
    ),
  ).toEqual({
    number: 'Número de tarjeta inválido',
    holder: 'Escribe el nombre como aparece en la tarjeta',
    expiry: 'Esta tarjeta ya venció',
    cvc: 'El CVC tiene 3 dígitos',
    installments: 'Elige entre 1 y 36 cuotas',
  });
  expect(
    validateCard(
      {
        number: '3782 822463 10005',
        holder: 'Laura Gómez',
        expiry: '12/29',
        cvc: '123',
        installments: 1,
      },
      now,
    ).number,
  ).toBe('Solo aceptamos VISA y Mastercard');
  expect(
    validateCard(
      {
        number: '4242424242424242',
        holder: 'Laura Gómez',
        expiry: '12/29',
        cvc: '123',
        installments: 36,
      },
      now,
    ),
  ).toEqual({});
});

it('validateCard handles empty number and malformed expiry', () => {
  const now = new Date(2026, 11, 13);
  const errors = validateCard(
    { number: '', holder: 'Laura Gómez', expiry: 'abc', cvc: '123', installments: 1 },
    now,
  );
  expect(errors).toEqual({
    number: 'Escribe el número de la tarjeta',
    expiry: 'Usa el formato MM/AA',
  });
});

it('validateCard rejects a short number of a known brand', () => {
  const now = new Date(2026, 11, 13);
  const errors = validateCard(
    { number: '4242', holder: 'Laura Gómez', expiry: '12/29', cvc: '123', installments: 1 },
    now,
  );
  expect(errors.number).toBe('Número de tarjeta inválido');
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
