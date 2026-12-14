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
