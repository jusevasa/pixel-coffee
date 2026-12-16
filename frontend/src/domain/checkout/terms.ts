import { t } from '@/i18n';

export function validateTerms(accepted: boolean): string | undefined {
  return accepted ? undefined : t('domain.termsRequired');
}
