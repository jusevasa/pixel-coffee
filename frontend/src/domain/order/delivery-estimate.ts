import { t } from '@/i18n';

const ESTIMATE_KEYS: Readonly<Record<string, string>> = {
  BOG: 'domain.estimate.bogota',
};

const DEFAULT_ESTIMATE_KEY = 'domain.estimate.other';

export function deliveryEstimate(cityCode: string): string {
  return t(ESTIMATE_KEYS[cityCode] ?? DEFAULT_ESTIMATE_KEY);
}
