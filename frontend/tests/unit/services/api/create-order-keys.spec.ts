import { memoryStorage, throwingStorage } from '@tests/support/factories/storage.fakes';
import { describe, expect, it } from 'vitest';
import { MAX_ORDER_KEYS, ORDER_KEYS_STORAGE_KEY } from '@/services/api/api.constants';
import { createOrderKeys } from '@/services/api/create-order-keys';

describe('order keys', () => {
  it('remembers the key of an order and finds it from another instance on the same storage', () => {
    const storage = memoryStorage();
    createOrderKeys(storage).remember('order-1', 'key-1');
    expect(createOrderKeys(storage).find('order-1')).toBe('key-1');
    expect(createOrderKeys(storage).find('order-2')).toBeNull();
  });

  it('replaces the key of an order that is remembered again', () => {
    const keys = createOrderKeys(memoryStorage());
    keys.remember('order-1', 'old');
    keys.remember('order-1', 'new');
    expect(keys.find('order-1')).toBe('new');
  });

  it('keeps only the most recent orders', () => {
    const keys = createOrderKeys(memoryStorage());
    for (let n = 0; n <= MAX_ORDER_KEYS; n += 1) keys.remember(`order-${n}`, `key-${n}`);
    expect(keys.find('order-0')).toBeNull();
    expect(keys.find(`order-${MAX_ORDER_KEYS}`)).toBe(`key-${MAX_ORDER_KEYS}`);
  });

  it('ignores a corrupt or malformed stored value', () => {
    const corrupt = createOrderKeys(memoryStorage({ [ORDER_KEYS_STORAGE_KEY]: '{nope' }));
    const malformed = createOrderKeys(
      memoryStorage({
        [ORDER_KEYS_STORAGE_KEY]: JSON.stringify([['a'], ['b', 2], 'c', ['d', 'k']]),
      }),
    );
    const notAList = createOrderKeys(memoryStorage({ [ORDER_KEYS_STORAGE_KEY]: '{"a":1}' }));
    expect(corrupt.find('a')).toBeNull();
    expect(malformed.find('b')).toBeNull();
    expect(malformed.find('d')).toBe('k');
    expect(notAList.find('a')).toBeNull();
  });

  it('works in memory without storage or when storage fails', () => {
    for (const keys of [createOrderKeys(null), createOrderKeys(throwingStorage())]) {
      keys.remember('order-1', 'key-1');
      expect(keys.find('order-1')).toBe('key-1');
    }
  });
});
