const SLASH_EXPIRY = /^(\d{2})\/(\d{2}|\d{4})$/;
const COMPACT_EXPIRY = /^(\d{2})(\d{2})$/;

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
