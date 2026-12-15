import type { CartChange } from '@/domain/cart/cart-change';
import type { Product } from '@/services/types/product';
import type { StockShortage } from '@/services/types/stock-shortage';
import type { CartItem } from '@/store/types/cart-state';

export interface CartAdjustment {
  items: CartItem[];
  changes: CartChange[];
}

type LimitFor = (item: CartItem, product: Product) => number;

function limitItem(item: CartItem, product: Product, limit: number): CartAdjustment {
  if (limit <= 0) {
    return { items: [], changes: [{ name: product.name, kind: 'removed', quantity: 0 }] };
  }
  if (item.quantity <= limit) return { items: [item], changes: [] };
  return {
    items: [{ productId: item.productId, quantity: limit }],
    changes: [{ name: product.name, kind: 'reduced', quantity: limit }],
  };
}

function limitAll(
  items: readonly CartItem[],
  products: readonly Product[],
  limitFor: LimitFor,
  keepUnknown: boolean,
): CartAdjustment {
  const result: CartAdjustment = { items: [], changes: [] };
  for (const item of items) {
    const product = products.find((candidate) => candidate.id === item.productId);
    if (!product) {
      if (keepUnknown) result.items.push(item);
      continue;
    }
    const adjusted = limitItem(item, product, limitFor(item, product));
    result.items.push(...adjusted.items);
    result.changes.push(...adjusted.changes);
  }
  return result;
}

export function adjustToStock(
  items: readonly CartItem[],
  products: readonly Product[],
): CartAdjustment {
  return limitAll(items, products, (_item, product) => product.stock, false);
}

export function applyShortages(
  items: readonly CartItem[],
  shortages: readonly StockShortage[],
  products: readonly Product[],
): CartAdjustment {
  const available = new Map(shortages.map((shortage) => [shortage.productId, shortage.available]));
  return limitAll(
    items,
    products,
    (item) => available.get(item.productId) ?? Number.POSITIVE_INFINITY,
    true,
  );
}
