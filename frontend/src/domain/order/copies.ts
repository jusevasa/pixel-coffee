import { t } from '@/i18n';

function joinNumbers(copies: number[]): string {
  const tags = copies.map((copy) => `#${copy}`);
  const last = tags.at(-1) ?? '';
  if (tags.length === 1) return last;
  return `${tags.slice(0, -1).join(', ')} ${t('domain.and')} ${last}`;
}

export function copiesLabel(copies: number[]): string {
  return `${t('domain.copyNoun', copies.length)} ${joinNumbers(copies)}`;
}

interface WorkLineInput {
  name: string;
  copies: number[];
  quantity: number;
}

export function workLine({ name, copies, quantity }: WorkLineInput): string {
  if (copies.length > 0) return `${name} · ${copiesLabel(copies)}`;
  return `${name} · ${t('domain.copies', quantity)}`;
}

function ownedText(copies: number[]): string {
  const key = copies.length === 1 ? 'domain.ownedOne' : 'domain.ownedMany';
  return t(key, { numbers: joinNumbers(copies) });
}

export function orderNotice(items: readonly { name: string; copies: number[] }[]): string | null {
  const parts = items
    .filter((item) => item.copies.length > 0)
    .map((item) => `${item.name}: ${ownedText(item.copies)}`);
  return parts.length === 0 ? null : `${parts.join('. ')}.`;
}
