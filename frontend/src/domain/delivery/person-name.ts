const NAME_PATTERN = /^[\p{L}][\p{L} .'’-]*$/u;

export function isValidPersonName(raw: string): boolean {
  const value = raw.normalize('NFC').trim();
  return value.length >= 3 && value.length <= 120 && NAME_PATTERN.test(value);
}
