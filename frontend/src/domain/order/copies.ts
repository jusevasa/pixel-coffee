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

interface WorkLineInput {
  name: string;
  copies: number[];
  editionSize: number;
  quantity: number;
}

export function workLine({ name, copies, editionSize, quantity }: WorkLineInput): string {
  if (copies.length > 0) return `${name} · ${copiesLabel(copies, editionSize)}`;
  return `${name} · ${quantity} ${quantity === 1 ? 'copia' : 'copias'}`;
}

function ownedText(copies: number[]): string {
  if (copies.length === 1) return `la copia ${joinNumbers(copies)} es tuya`;
  return `las copias ${joinNumbers(copies)} son tuyas`;
}

export function orderNotice(items: readonly { name: string; copies: number[] }[]): string | null {
  const parts = items
    .filter((item) => item.copies.length > 0)
    .map((item) => `${item.name}: ${ownedText(item.copies)}`);
  return parts.length === 0 ? null : `${parts.join('. ')}.`;
}
