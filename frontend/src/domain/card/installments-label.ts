import { t } from '@/i18n';

export function installmentsLabel(count: number): string {
  return t('domain.installments', count);
}
