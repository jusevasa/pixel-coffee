import { t } from '@/i18n';

const MAX_WORDED_COUNT = 12;

function countText(count: number): string {
  return count <= MAX_WORDED_COUNT ? t(`domain.countWord.${count}`) : String(count);
}

export function worksCountLine(count: number): string | null {
  if (count <= 0) return null;
  return t('domain.worksCountLine', { count: countText(count) }, count);
}
