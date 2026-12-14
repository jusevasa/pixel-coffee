import { expect, it } from 'vitest';
import { normalizePhone, validateDelivery } from '@/domain/delivery';

const valid = {
  fullName: 'Laura Gómez',
  email: 'laura@example.com',
  phone: '3001234567',
  cityCode: 'BOG',
  addressLine: 'Calle 1 # 2-3',
  addressDetail: '',
  acceptedTerms: true,
};

it.each([
  ['300 123 4567', '3001234567'],
  ['+57 300 123 4567', '3001234567'],
  ['(300) 123-4567', '3001234567'],
])('normalizePhone(%s)', (raw, digits) => expect(normalizePhone(raw)).toBe(digits));

it('validateDelivery accepts a complete draft', () => {
  expect(
    validateDelivery(
      {
        fullName: 'Laura O’Neil',
        email: 'laura@correo.com',
        phone: '300 123 4567',
        cityCode: 'BOG',
        addressLine: 'Cra. 7 # 72-41',
        addressDetail: '',
        acceptedTerms: true,
      },
      ['BOG', 'MDE'],
    ),
  ).toEqual({});
});

it('validateDelivery reports each field in Spanish', () => {
  expect(
    validateDelivery(
      {
        fullName: 'L',
        email: 'laura@',
        phone: '2001234567',
        cityCode: 'XXX',
        addressLine: '',
        addressDetail: 'x'.repeat(121),
        acceptedTerms: false,
      },
      ['BOG'],
    ),
  ).toEqual({
    fullName: 'Escribe tu nombre completo',
    email: 'Correo inválido',
    phone: 'Celular colombiano de 10 dígitos que empieza en 3',
    cityCode: 'Elige una ciudad de la lista',
    addressLine: 'Escribe la dirección completa',
    addressDetail: 'Máximo 120 caracteres',
    acceptedTerms: 'Debes aceptar los términos para continuar',
  });
});

it('validateDelivery accepts a decomposed name', () => {
  expect(
    validateDelivery(
      { ...valid, fullName: 'Jose\u0301 Pe\u0301rez', email: 'a@b.co', addressLine: 'Calle 1' },
      ['BOG'],
    ),
  ).toEqual({});
});

it('validateDelivery limits the address length', () => {
  expect(validateDelivery({ ...valid, addressLine: 'x'.repeat(161) }, ['BOG']).addressLine).toBe(
    'Máximo 160 caracteres',
  );
  expect(validateDelivery({ ...valid, addressLine: 'abcd' }, ['BOG']).addressLine).toBe(
    'Escribe la dirección completa',
  );
});

it('validateDelivery normalizes email case and accepts the 57 prefix', () => {
  expect(
    validateDelivery({ ...valid, email: ' LAURA@Example.COM ', phone: '+57 300 123 4567' }, [
      'BOG',
    ]),
  ).toEqual({});
});

it('validateDelivery rejects a name with digits and a too long email', () => {
  const errors = validateDelivery(
    { ...valid, fullName: 'Laura 123', email: `${'a'.repeat(250)}@b.co` },
    ['BOG'],
  );
  expect(errors.fullName).toBe('Escribe tu nombre completo');
  expect(errors.email).toBe('Correo inválido');
});
