import type { DeliveryField, DeliveryInput } from '@/domain/delivery/delivery.types';
import { isValidPersonName } from '@/domain/delivery/person-name';
import { normalizePhone } from '@/domain/delivery/phone';
import type { FieldErrors } from '@/domain/field-errors.types';
import { t } from '@/i18n';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;
const PHONE_PATTERN = /^3\d{9}$/;
const MAX_EMAIL_LENGTH = 254;
const MAX_ADDRESS_LINE = 160;
const MAX_ADDRESS_DETAIL = 120;

function isValidEmail(raw: string): boolean {
  const value = raw.trim().toLowerCase();
  return value.length <= MAX_EMAIL_LENGTH && EMAIL_PATTERN.test(value);
}

function addressLineError(raw: string): string | undefined {
  const length = raw.trim().length;
  if (length < 5) return t('domain.delivery.addressShort');
  if (length > MAX_ADDRESS_LINE) return t('domain.delivery.maxLength', { max: MAX_ADDRESS_LINE });
  return undefined;
}

export function validateDelivery(
  input: DeliveryInput,
  cityCodes: readonly string[],
): FieldErrors<DeliveryField> {
  const candidates: [DeliveryField, string | undefined][] = [
    ['fullName', isValidPersonName(input.fullName) ? undefined : t('domain.delivery.fullName')],
    ['email', isValidEmail(input.email) ? undefined : t('domain.delivery.email')],
    [
      'phone',
      PHONE_PATTERN.test(normalizePhone(input.phone)) ? undefined : t('domain.delivery.phone'),
    ],
    ['cityCode', cityCodes.includes(input.cityCode) ? undefined : t('domain.delivery.city')],
    ['addressLine', addressLineError(input.addressLine)],
    [
      'addressDetail',
      input.addressDetail.trim().length > MAX_ADDRESS_DETAIL
        ? t('domain.delivery.maxLength', { max: MAX_ADDRESS_DETAIL })
        : undefined,
    ],
  ];
  const errors: FieldErrors<DeliveryField> = {};
  for (const [field, message] of candidates) {
    if (message) errors[field] = message;
  }
  return errors;
}
