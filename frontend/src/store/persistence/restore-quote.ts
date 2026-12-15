import type { Quote, QuoteItem } from '@/services/types/quote';
import { type Dict, isDict } from '@/store/persistence/persisted-value';

const QUOTE_AMOUNTS = ['subtotalInCents', 'baseFeeInCents', 'deliveryFeeInCents', 'totalInCents'];
const ITEM_AMOUNTS = ['quantity', 'unitPriceInCents', 'subtotalInCents', 'available'];

function isCount(value: unknown): boolean {
  return Number.isInteger(value) && (value as number) >= 0;
}

function hasCounts(value: Dict, keys: readonly string[]): boolean {
  return keys.every((key) => isCount(value[key]));
}

function restoreItem(value: unknown): QuoteItem | null {
  if (!isDict(value) || typeof value.productId !== 'string') return null;
  if (!hasCounts(value, ITEM_AMOUNTS)) return null;
  return {
    productId: value.productId,
    quantity: value.quantity as number,
    unitPriceInCents: value.unitPriceInCents as number,
    subtotalInCents: value.subtotalInCents as number,
    available: value.available as number,
  };
}

function restoreItems(value: unknown): QuoteItem[] | null {
  if (!Array.isArray(value)) return null;
  const items = value.map(restoreItem);
  return items.every((item) => item !== null) ? (items as QuoteItem[]) : null;
}

export function restoreQuote(value: unknown): Quote | null {
  if (!isDict(value) || value.currency !== 'COP') return null;
  if (typeof value.cityCode !== 'string' || typeof value.cityName !== 'string') return null;
  const items = restoreItems(value.items);
  if (!items || !hasCounts(value, QUOTE_AMOUNTS)) return null;
  return {
    items,
    cityCode: value.cityCode,
    cityName: value.cityName,
    subtotalInCents: value.subtotalInCents as number,
    baseFeeInCents: value.baseFeeInCents as number,
    deliveryFeeInCents: value.deliveryFeeInCents as number,
    totalInCents: value.totalInCents as number,
    currency: 'COP',
  };
}
