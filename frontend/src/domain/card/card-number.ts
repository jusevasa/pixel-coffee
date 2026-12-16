import { CARD_GROUPS, cardLength } from '@/domain/card/card.constants';
import type { CardBrand } from '@/domain/card/card.types';

export function normalizeCardNumber(raw: string): string {
  return raw.replace(/\D/g, '');
}

export function luhnValid(digits: string): boolean {
  if (digits.length === 0 || /\D/.test(digits)) return false;
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let digit = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
  }
  return sum % 10 === 0;
}

function isMastercardPrefix(digits: string): boolean {
  const two = Number(digits.slice(0, 2));
  if (digits.length >= 2 && two >= 51 && two <= 55) return true;
  const four = Number(digits.slice(0, 4));
  return digits.length >= 4 && four >= 2221 && four <= 2720;
}

export function detectBrand(digits: string): CardBrand | null {
  if (digits.startsWith('34') || digits.startsWith('37')) return 'AMEX';
  if (digits.startsWith('4')) return 'VISA';
  if (isMastercardPrefix(digits)) return 'MASTERCARD';
  return null;
}

export function formatCardNumber(raw: string): string {
  const brand = detectBrand(normalizeCardNumber(raw));
  const digits = normalizeCardNumber(raw).slice(0, cardLength(brand));
  const groups: string[] = [];
  let start = 0;
  for (const size of CARD_GROUPS[brand ?? 'VISA']) {
    if (start >= digits.length) break;
    groups.push(digits.slice(start, start + size));
    start += size;
  }
  return groups.join(' ');
}
