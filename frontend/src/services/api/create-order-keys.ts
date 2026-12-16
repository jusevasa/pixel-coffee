import { MAX_ORDER_KEYS, ORDER_KEYS_STORAGE_KEY } from '@/services/api/api.constants';
import type { OrderKeys } from '@/services/api/order-keys.interface';

type Entry = [orderId: string, key: string];

function isEntry(value: unknown): value is Entry {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    typeof value[0] === 'string' &&
    typeof value[1] === 'string'
  );
}

function parse(raw: string | null): Entry[] {
  if (raw === null) return [];
  try {
    const data: unknown = JSON.parse(raw);
    return Array.isArray(data) ? data.filter(isEntry) : [];
  } catch {
    return [];
  }
}

export function createOrderKeys(storage: Storage | null): OrderKeys {
  let memory: Entry[] = [];

  function read(): Entry[] {
    try {
      return storage ? parse(storage.getItem(ORDER_KEYS_STORAGE_KEY)) : memory;
    } catch {
      return memory;
    }
  }

  function write(entries: Entry[]): void {
    memory = entries;
    try {
      storage?.setItem(ORDER_KEYS_STORAGE_KEY, JSON.stringify(entries));
    } catch {
      return;
    }
  }

  return {
    find(orderId) {
      return read().find(([id]) => id === orderId)?.[1] ?? null;
    },
    remember(orderId, key) {
      const others = read().filter(([id]) => id !== orderId);
      write([...others, [orderId, key] as Entry].slice(-MAX_ORDER_KEYS));
    },
  };
}
