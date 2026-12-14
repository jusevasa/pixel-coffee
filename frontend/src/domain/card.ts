import { type FieldErrors, isValidPersonName } from './delivery';

export type CardBrand = 'VISA' | 'MASTERCARD';

export type CardField = 'number' | 'holder' | 'expiry' | 'cvc' | 'installments';

export type CardInput = {
  number: string;
  holder: string;
  expiry: string;
  cvc: string;
  installments: number;
};

const CARD_LENGTH = 16;
const MAX_INSTALLMENTS = 36;
const SLASH_EXPIRY = /^(\d{2})\/(\d{2}|\d{4})$/;
const COMPACT_EXPIRY = /^(\d{2})(\d{2})$/;
const CVC_PATTERN = /^\d{3}$/;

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
  if (digits.startsWith('4')) return 'VISA';
  if (isMastercardPrefix(digits)) return 'MASTERCARD';
  return null;
}

export function formatCardNumber(raw: string): string {
  const digits = normalizeCardNumber(raw).slice(0, CARD_LENGTH);
  const groups: string[] = [];
  for (let start = 0; start < digits.length; start += 4) {
    groups.push(digits.slice(start, start + 4));
  }
  return groups.join(' ');
}

export function formatExpiry(raw: string, previous: string): string {
  const all = raw.replace(/\D/g, '').slice(0, 6);
  const digits = all.length === 6 ? all.slice(0, 2) + all.slice(4) : all.slice(0, 4);
  if (digits.length > 2) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  if (digits.length === 2 && raw.length >= previous.length) return `${digits}/`;
  return digits;
}

export function parseExpiry(raw: string): { month: number; year: number } | null {
  const value = raw.trim();
  const match = SLASH_EXPIRY.exec(value) ?? COMPACT_EXPIRY.exec(value);
  if (!match) return null;
  const month = Number(match[1]);
  if (month < 1 || month > 12) return null;
  const yearText = match[2];
  const year = yearText.length === 2 ? 2000 + Number(yearText) : Number(yearText);
  return { month, year };
}

export function isExpired(expiry: { month: number; year: number }, now: Date): boolean {
  const expiryIndex = expiry.year * 12 + expiry.month;
  const nowIndex = now.getFullYear() * 12 + now.getMonth() + 1;
  return expiryIndex < nowIndex;
}

function numberError(raw: string): string | undefined {
  const digits = normalizeCardNumber(raw);
  if (digits.length === 0) return 'Escribe el número de la tarjeta';
  if (detectBrand(digits) === null) return 'Solo aceptamos VISA y Mastercard';
  if (digits.length !== CARD_LENGTH || !luhnValid(digits)) return 'Número de tarjeta inválido';
  return undefined;
}

function expiryError(raw: string, now: Date): string | undefined {
  const expiry = parseExpiry(raw);
  if (expiry === null) return 'Usa el formato MM/AA';
  if (isExpired(expiry, now)) return 'Esta tarjeta ya venció';
  return undefined;
}

function installmentsError(value: number): string | undefined {
  const valid = Number.isInteger(value) && value >= 1 && value <= MAX_INSTALLMENTS;
  return valid ? undefined : `Elige entre 1 y ${MAX_INSTALLMENTS} cuotas`;
}

export function validateCard(input: CardInput, now: Date): FieldErrors<CardField> {
  const candidates: [CardField, string | undefined][] = [
    ['number', numberError(input.number)],
    [
      'holder',
      isValidPersonName(input.holder) ? undefined : 'Escribe el nombre como aparece en la tarjeta',
    ],
    ['expiry', expiryError(input.expiry, now)],
    ['cvc', CVC_PATTERN.test(input.cvc) ? undefined : 'El CVC tiene 3 dígitos'],
    ['installments', installmentsError(input.installments)],
  ];
  const errors: FieldErrors<CardField> = {};
  for (const [field, message] of candidates) {
    if (message) errors[field] = message;
  }
  return errors;
}
