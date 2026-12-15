import { STORAGE_KEY } from '@/store/persistence/persistence.constants';

export function safeGetItem(storage: Storage | null, key: string = STORAGE_KEY): string | null {
  try {
    return storage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

export function safeSetItem(storage: Storage, value: string, key: string = STORAGE_KEY): void {
  try {
    storage.setItem(key, value);
  } catch {
    return;
  }
}

export function safeRemoveItem(storage: Storage | null, key: string): void {
  try {
    storage?.removeItem(key);
  } catch {
    return;
  }
}
