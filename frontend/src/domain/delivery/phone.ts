const PHONE_WITH_PREFIX_LENGTH = 12;

export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === PHONE_WITH_PREFIX_LENGTH && digits.startsWith('57')) return digits.slice(2);
  return digits;
}
