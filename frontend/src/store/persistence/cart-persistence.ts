import {
  CART_TTL_MS,
  MAX_COPIES_PER_WORK,
  MAX_WORKS_PER_ORDER,
} from '@/domain/cart/cart.constants';
import type { CartItem, CartState } from '@/store/modules/cart/state';

export const CART_STORAGE_KEY = 'pixel-coffee:cart:v1';

export interface PersistedCart {
  version: 1;
  changedAt: string | null;
  items: CartItem[];
}

type Dict = Record<string, unknown>;

function isDict(value: unknown): value is Dict {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function isFresh(changedAt: unknown, now: Date): boolean {
  if (typeof changedAt !== 'string') return false;
  const time = Date.parse(changedAt);
  const age = now.getTime() - time;
  return !Number.isNaN(time) && age >= 0 && age <= CART_TTL_MS;
}

function toItem(entry: unknown): CartItem | null {
  if (!isDict(entry)) return null;
  const { productId, quantity } = entry;
  if (typeof productId !== 'string' || productId === '') return null;
  if (!Number.isInteger(quantity)) return null;
  const count = quantity as number;
  if (count < 1 || count > MAX_COPIES_PER_WORK) return null;
  return { productId, quantity: count };
}

function toItems(entries: unknown[]): CartItem[] {
  const items: CartItem[] = [];
  for (const entry of entries) {
    const item = toItem(entry);
    const repeated = item && items.some((existing) => existing.productId === item.productId);
    if (item && !repeated) items.push(item);
  }
  return items.slice(0, MAX_WORKS_PER_ORDER);
}

export function cartSnapshot(cart: CartState): PersistedCart {
  return {
    version: 1,
    changedAt: cart.changedAt,
    items: cart.items.map((item) => ({ productId: item.productId, quantity: item.quantity })),
  };
}

export function readPersistedCart(raw: string | null, now: Date): CartItem[] | null {
  if (raw === null) return null;
  const data = parseJson(raw);
  if (!isDict(data) || data.version !== 1 || !isFresh(data.changedAt, now)) return null;
  if (!Array.isArray(data.items)) return null;
  return toItems(data.items);
}
