import { memoryStorage, throwingStorage } from '@tests/support/factories/storage.fakes';
import { expect, it } from 'vitest';
import { STORAGE_KEY } from '@/store/persistence/persistence.constants';
import { safeGetItem, safeSetItem } from '@/store/persistence/safe-storage';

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
