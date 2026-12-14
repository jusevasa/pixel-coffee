import { err, ok } from '@/shared/result';
import { Result } from '@/shared/result.types';
import { CITIES, City } from './cities';

export type { City, CityCode } from './cities';
export { BASE_FEE_IN_CENTS, CITIES } from './cities';

export type CardBrand = 'VISA' | 'MASTERCARD';

export const MAX_QUANTITY = 5;
export const RESERVATION_MINUTES = 15;
const MAX_INSTALLMENTS = 36;
const CARD_BRANDS: readonly CardBrand[] = ['VISA', 'MASTERCARD'];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;
const PHONE_PATTERN = /^3\d{9}$/;
const LAST4_PATTERN = /^\d{4}$/;
const NAME_PATTERN = /^[\p{L}][\p{L} .'\u2019-]*$/u;
const MAX_EMAIL_LENGTH = 254;

export function parseEmail(raw: string): Result<string, string> {
  const value = raw.trim().toLowerCase();
  if (value.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(value)) return err('Correo inválido');
  return ok(value);
}

export function parseColombianPhone(raw: string): Result<string, string> {
  const digits = raw.replace(/\D/g, '');
  const local = digits.length === 12 && digits.startsWith('57') ? digits.slice(2) : digits;
  if (!PHONE_PATTERN.test(local)) return err('Celular inválido');
  return ok(local);
}

export function parseQuantity(raw: number): Result<number, string> {
  if (!Number.isInteger(raw) || raw < 1 || raw > MAX_QUANTITY) {
    return err(`La cantidad debe ser de 1 a ${MAX_QUANTITY}`);
  }
  return ok(raw);
}

export function parseCity(raw: string): Result<City, string> {
  const city = CITIES.find((c) => c.code === raw);
  return city ? ok(city) : err('Ciudad no disponible');
}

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

export function parseFullName(raw: string): Result<string, string> {
  const value = raw.normalize('NFC').trim();
  if (value.length < 3 || value.length > 120 || !NAME_PATTERN.test(value)) {
    return err('Nombre inválido');
  }
  return ok(value);
}

export function parseAddressLine(raw: string): Result<string, string> {
  const value = raw.trim();
  if (value.length < 5 || value.length > 160) return err('Dirección inválida');
  return ok(value);
}

export function parseAddressDetail(raw: string | undefined): Result<string | null, string> {
  const value = (raw ?? '').trim();
  if (value.length === 0) return ok(null);
  if (value.length > 120) return err('Detalle de dirección inválido');
  return ok(value);
}
