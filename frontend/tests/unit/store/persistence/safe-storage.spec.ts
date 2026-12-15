import { memoryStorage, throwingStorage } from '@tests/support/factories/storage.fakes';
import { expect, it } from 'vitest';
import { LEGACY_STORAGE_KEY, STORAGE_KEY } from '@/store/persistence/persistence.constants';
import { safeGetItem, safeRemoveItem, safeSetItem } from '@/store/persistence/safe-storage';

it('safeGetItem reads the stored flow and returns null without storage', () => {
  expect(safeGetItem(null)).toBeNull();
  expect(safeGetItem(memoryStorage())).toBeNull();
  expect(safeGetItem(memoryStorage({ [STORAGE_KEY]: 'x' }))).toBe('x');
});

it('safeGetItem and safeSetItem swallow storage errors', () => {
  expect(safeGetItem(throwingStorage())).toBeNull();
  expect(() => safeSetItem(throwingStorage(), 'x')).not.toThrow();
});

it('safeSetItem writes under the storage key', () => {
  const storage = memoryStorage();
  safeSetItem(storage, 'x');
  expect(storage.getItem(STORAGE_KEY)).toBe('x');
});

it('safeRemoveItem removes one key and swallows a missing or failing storage', () => {
  expect(LEGACY_STORAGE_KEY).toBe('pixel-coffee:v1');
  const storage = memoryStorage({ [LEGACY_STORAGE_KEY]: 'viejo', [STORAGE_KEY]: 'x' });
  safeRemoveItem(storage, LEGACY_STORAGE_KEY);
  expect(storage.getItem(LEGACY_STORAGE_KEY)).toBeNull();
  expect(storage.getItem(STORAGE_KEY)).toBe('x');
  expect(() => safeRemoveItem(null, LEGACY_STORAGE_KEY)).not.toThrow();
  expect(() => safeRemoveItem(throwingStorage(), LEGACY_STORAGE_KEY)).not.toThrow();
});
