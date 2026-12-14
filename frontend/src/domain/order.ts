function joinNumbers(copies: number[]): string {
  const tags = copies.map((copy) => `#${copy}`);
  const last = tags.at(-1) ?? '';
  if (tags.length === 1) return last;
  return `${tags.slice(0, -1).join(', ')} y ${last}`;
}

export function copiesLabel(copies: number[], editionSize: number): string {
  const noun = copies.length === 1 ? 'copia' : 'copias';
  return `${noun} ${joinNumbers(copies)} de ${editionSize}`;
}

function remainingText(stock: number): string {
  if (stock === 0) return 'Era la última';
  if (stock === 1) return 'Ahora queda 1';
  return `Ahora quedan ${stock}`;
}

function ownedText(copies: number[]): string {
  if (copies.length === 1) return `La copia ${joinNumbers(copies)} es tuya`;
  return `Las copias ${joinNumbers(copies)} son tuyas`;
}

export function approvalNotice(copies: number[], stock: number): string {
  return `${ownedText(copies)}. ${remainingText(stock)}`;
}

export const FINAL_STATUSES = ['APPROVED', 'DECLINED', 'VOIDED', 'ERROR', 'EXPIRED'] as const;

export function isFinalStatus(status: string | null): boolean {
  return status !== null && (FINAL_STATUSES as readonly string[]).includes(status);
}
