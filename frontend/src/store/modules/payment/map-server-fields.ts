import type { DeliveryField } from '@/domain/delivery/delivery.types';
import type { FieldErrors } from '@/domain/field-errors.types';
import { SERVER_FIELDS } from '@/store/modules/payment/server-fields.constants';

export function mapServerFields(fields: Record<string, string>): FieldErrors<DeliveryField> {
  const mapped: FieldErrors<DeliveryField> = {};
  for (const [key, message] of Object.entries(fields)) {
    const target = SERVER_FIELDS[key];
    if (target) mapped[target] = message;
  }
  return mapped;
}
