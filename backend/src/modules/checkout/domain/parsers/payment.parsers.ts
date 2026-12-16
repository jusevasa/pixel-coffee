import { CardBrand } from '@/modules/checkout/domain/enums/card-brand.enum';
import { Result } from '@/shared/types/result.types';
import { err, ok } from '@/shared/utils/result';

const MAX_INSTALLMENTS = 36;
const CARD_BRANDS: readonly CardBrand[] = [CardBrand.Visa, CardBrand.Mastercard, CardBrand.Amex];
const LAST4_PATTERN = /^\d{4}$/;

export function parseInstallments(raw: number): Result<number, string> {
  if (!Number.isInteger(raw) || raw < 1 || raw > MAX_INSTALLMENTS) {
    return err(`Las cuotas deben ser de 1 a ${MAX_INSTALLMENTS}`);
  }
  return ok(raw);
}

export function parseCardBrand(raw: string): Result<CardBrand, string> {
  const brand = CARD_BRANDS.find((b) => b === raw);
  return brand ? ok(brand) : err('Franquicia no disponible');
}

export function parseLast4(raw: string): Result<string, string> {
  return LAST4_PATTERN.test(raw) ? ok(raw) : err('Últimos 4 dígitos inválidos');
}
