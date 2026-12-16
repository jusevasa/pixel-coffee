import { BRAND_NAMES } from '@/domain/card/brand-names';
import type { CardBrand } from '@/domain/card/card.types';
import { installmentsLabel } from '@/domain/card/installments-label';

const PART_SEPARATOR = ', ';

export function deliverySummary(
  delivery: { addressLine: string; addressDetail: string },
  cityName: string,
): string {
  return [delivery.addressLine, delivery.addressDetail, cityName]
    .map((part) => part.trim())
    .filter((part) => part !== '')
    .join(PART_SEPARATOR);
}

export function cardSummary(meta: {
  brand: CardBrand;
  last4: string;
  installments: number;
}): string {
  return `${BRAND_NAMES[meta.brand]} •••• ${meta.last4} · ${installmentsLabel(meta.installments)}`;
}
