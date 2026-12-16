import { cardLength, cvcLength } from '@/domain/card/card.constants';
import type { CardField, CardInput } from '@/domain/card/card.types';
import { isExpired, parseExpiry } from '@/domain/card/card-expiry';
import { detectBrand, luhnValid, normalizeCardNumber } from '@/domain/card/card-number';
import { isValidPersonName } from '@/domain/delivery/person-name';
import type { FieldErrors } from '@/domain/field-errors.types';
import { t } from '@/i18n';

const MAX_INSTALLMENTS = 36;

function numberError(raw: string): string | undefined {
  const digits = normalizeCardNumber(raw);
  if (digits.length === 0) return t('domain.card.numberRequired');
  const brand = detectBrand(digits);
  if (brand === null) return t('domain.card.brandUnsupported');
  if (digits.length !== cardLength(brand) || !luhnValid(digits))
    return t('domain.card.numberInvalid');
  return undefined;
}

function expiryError(raw: string, now: Date): string | undefined {
  const expiry = parseExpiry(raw);
  if (expiry === null) return t('domain.card.expiryFormat');
  if (isExpired(expiry, now)) return t('domain.card.expired');
  return undefined;
}

function cvcError(cvc: string, number: string): string | undefined {
  const size = cvcLength(detectBrand(normalizeCardNumber(number)));
  const valid = cvc.length === size && /^\d+$/.test(cvc);
  return valid ? undefined : t('domain.card.cvc', { size });
}

function installmentsError(value: number): string | undefined {
  const valid = Number.isInteger(value) && value >= 1 && value <= MAX_INSTALLMENTS;
  return valid ? undefined : t('domain.card.installments', { max: MAX_INSTALLMENTS });
}

export function validateCard(input: CardInput, now: Date): FieldErrors<CardField> {
  const candidates: [CardField, string | undefined][] = [
    ['number', numberError(input.number)],
    ['holder', isValidPersonName(input.holder) ? undefined : t('domain.card.holder')],
    ['expiry', expiryError(input.expiry, now)],
    ['cvc', cvcError(input.cvc, input.number)],
    ['installments', installmentsError(input.installments)],
  ];
  const errors: FieldErrors<CardField> = {};
  for (const [field, message] of candidates) {
    if (message) errors[field] = message;
  }
  return errors;
}
