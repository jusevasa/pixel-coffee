const REFERENCE_PREFIX = 'PC-';
const REFERENCE_DIGITS = 6;

export function maskEmail(email: string): string {
  const at = email.lastIndexOf('@');
  return `${email.slice(0, 1)}***${email.slice(at)}`;
}

export function formatReference(sequence: number): string {
  return `${REFERENCE_PREFIX}${String(sequence).padStart(REFERENCE_DIGITS, '0')}`;
}
