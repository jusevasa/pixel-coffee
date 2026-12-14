const REFERENCE_PREFIX = 'PC-';
const REFERENCE_DIGITS = 6;
const REFERENCE_SUFFIX_LENGTH = 6;

export function maskEmail(email: string): string {
  const at = email.lastIndexOf('@');
  return `${email.slice(0, 1)}***${email.slice(at)}`;
}

export function referenceSuffix(uuid: string): string {
  return uuid.replace(/-/g, '').slice(-REFERENCE_SUFFIX_LENGTH).toUpperCase();
}

export function formatReference(sequence: number, suffix: string): string {
  return `${REFERENCE_PREFIX}${String(sequence).padStart(REFERENCE_DIGITS, '0')}-${suffix}`;
}
