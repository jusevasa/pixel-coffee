import type { CardBrand } from '@/domain/card/card.types';

export const CARD_LENGTHS: Readonly<Record<CardBrand, number>> = {
  VISA: 16,
  MASTERCARD: 16,
  AMEX: 15,
};

export const CVC_LENGTHS: Readonly<Record<CardBrand, number>> = {
  VISA: 3,
  MASTERCARD: 3,
  AMEX: 4,
};

export const CARD_GROUPS: Readonly<Record<CardBrand, readonly number[]>> = {
  VISA: [4, 4, 4, 4],
  MASTERCARD: [4, 4, 4, 4],
  AMEX: [4, 6, 5],
};

export function cardLength(brand: CardBrand | null): number {
  return CARD_LENGTHS[brand ?? 'VISA'];
}

export function cvcLength(brand: CardBrand | null): number {
  return CVC_LENGTHS[brand ?? 'VISA'];
}
