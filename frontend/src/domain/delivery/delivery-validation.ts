import type { DeliveryField, DeliveryInput } from '@/domain/delivery/delivery.types';
import { isValidPersonName } from '@/domain/delivery/person-name';
import { normalizePhone } from '@/domain/delivery/phone';
import type { FieldErrors } from '@/domain/field-errors.types';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;
const PHONE_PATTERN = /^3\d{9}$/;
const MAX_EMAIL_LENGTH = 254;

function isValidEmail(raw: string): boolean {
  const value = raw.trim().toLowerCase();
  return value.length <= MAX_EMAIL_LENGTH && EMAIL_PATTERN.test(value);
}

function addressLineError(raw: string): string | undefined {
  const length = raw.trim().length;
  if (length < 5) return 'Escribe la dirección completa';
  if (length > 160) return 'Máximo 160 caracteres';
  return undefined;
}

export function validateDelivery(
  input: DeliveryInput,
  cityCodes: readonly string[],
): FieldErrors<DeliveryField> {
  const candidates: [DeliveryField, string | undefined][] = [
    ['fullName', isValidPersonName(input.fullName) ? undefined : 'Escribe tu nombre completo'],
    ['email', isValidEmail(input.email) ? undefined : 'Correo inválido'],
    [
      'phone',
      PHONE_PATTERN.test(normalizePhone(input.phone))
        ? undefined
        : 'Celular colombiano de 10 dígitos que empieza en 3',
    ],
    ['cityCode', cityCodes.includes(input.cityCode) ? undefined : 'Elige una ciudad de la lista'],
    ['addressLine', addressLineError(input.addressLine)],
    [
      'addressDetail',
      input.addressDetail.trim().length > 120 ? 'Máximo 120 caracteres' : undefined,
    ],
    [
      'acceptedTerms',
      input.acceptedTerms ? undefined : 'Debes aceptar los términos para continuar',
    ],
  ];
  const errors: FieldErrors<DeliveryField> = {};
  for (const [field, message] of candidates) {
    if (message) errors[field] = message;
  }
  return errors;
}
