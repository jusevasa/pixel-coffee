import { t } from '@/i18n';

export function emptyResultsMessage(q: string): string {
  return q ? t('domain.emptyQuery', { query: q }) : t('domain.emptyFilters');
}
