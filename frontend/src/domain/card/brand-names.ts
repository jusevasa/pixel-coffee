import type { CardBrand } from '@/domain/card/card.types';

export const BRAND_NAMES: Readonly<Record<CardBrand, string>> = {
  VISA: 'VISA',
  MASTERCARD: 'Mastercard',
  AMEX: 'American Express',
};
