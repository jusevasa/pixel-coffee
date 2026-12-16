import { expect, it } from 'vitest';
import { validateCard } from '@/domain/card/card-validation';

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
        number: '6011 1111 1111 1117',
        holder: 'Laura Gómez',
        expiry: '12/29',
        cvc: '123',
        installments: 1,
      },
      now,
    ).number,
  ).toBe('Solo aceptamos Visa, Mastercard y American Express');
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

it('validateCard accepts American Express with 15 digits and a 4-digit cvc', () => {
  const now = new Date('2026-12-15T12:00:00Z');
  const amex = {
    number: '3782 822463 10005',
    holder: 'Laura Gómez',
    expiry: '12/29',
    cvc: '1234',
    installments: 1,
  };
  expect(validateCard(amex, now)).toEqual({});
  expect(validateCard({ ...amex, cvc: '123' }, now).cvc).toBe('El CVC tiene 4 dígitos');
  expect(validateCard({ ...amex, number: '3782 8224 6310 0050' }, now).number).toBe(
    'Número de tarjeta inválido',
  );
  expect(validateCard({ ...amex, number: '4242 4242 4242 4242', cvc: '1234' }, now).cvc).toBe(
    'El CVC tiene 3 dígitos',
  );
});
