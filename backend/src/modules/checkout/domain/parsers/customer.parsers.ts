import { Result } from '@/shared/types/result.types';
import { err, ok } from '@/shared/utils/result';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;
const PHONE_PATTERN = /^3\d{9}$/;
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

export function parseFullName(raw: string): Result<string, string> {
  const value = raw.normalize('NFC').trim();
  if (value.length < 3 || value.length > 120 || !NAME_PATTERN.test(value)) {
    return err('Nombre inválido');
  }
  return ok(value);
}
