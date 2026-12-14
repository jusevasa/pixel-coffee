import { STORAGE_KEY } from '@/store/persistence/persistence.constants';

export function safeGetItem(storage: Storage | null): string | null {
  try {
    return storage?.getItem(STORAGE_KEY) ?? null;
  } catch {
    return null;
  }
}

export function safeSetItem(storage: Storage, value: string): void {
  try {
    storage.setItem(STORAGE_KEY, value);
  } catch {
    return;
  }
}
