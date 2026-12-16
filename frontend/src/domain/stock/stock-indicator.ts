import { LOW_STOCK, MAX_DOTS } from '@/domain/stock/stock.constants';
import type { StockIndicator } from '@/domain/stock/stock.types';
import { t } from '@/i18n';

function dotsFor(stock: number, editionSize: number): { filled: number; total: number } {
  if (editionSize <= MAX_DOTS) return { filled: stock, total: editionSize };
  const filled = Math.max(1, Math.round((stock / editionSize) * MAX_DOTS));
  return { filled, total: MAX_DOTS };
}

export function stockIndicator(stock: number, editionSize: number): StockIndicator {
  if (stock <= 0) {
    return {
      filled: 0,
      total: Math.min(editionSize, MAX_DOTS),
      tone: 'soldOut',
      label: t('domain.stock.soldOut'),
    };
  }
  const dots = dotsFor(stock, editionSize);
  if (stock === 1) return { ...dots, tone: 'low', label: t('domain.stock.lastOne') };
  if (stock <= LOW_STOCK)
    return { ...dots, tone: 'low', label: t('domain.stock.lastFew', { n: stock }) };
  return {
    ...dots,
    tone: 'normal',
    label: t('domain.stock.left', { stock, edition: editionSize }),
  };
}
