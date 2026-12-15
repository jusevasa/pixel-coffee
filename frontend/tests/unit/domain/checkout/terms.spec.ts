import { expect, it } from 'vitest';
import { validateTerms } from '@/domain/checkout/terms';

it('validateTerms asks to accept the terms until they are accepted', () => {
  expect(validateTerms(false)).toBe('Debes aceptar los términos para continuar');
  expect(validateTerms(true)).toBeUndefined();
});
