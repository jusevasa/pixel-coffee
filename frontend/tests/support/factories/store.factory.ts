import { fakeApi } from '@tests/support/factories/api.fake';
import { fakeTokenizer } from '@tests/support/factories/tokenizer.fake';
import { createAppStore } from '@/store';
import type { StoreDeps } from '@/store/types/store-deps';

export function aStore(overrides: Partial<StoreDeps> = {}) {
  let counter = 0;
  const api = overrides.api ?? fakeApi();
  const deps: StoreDeps = {
    api,
    tokenizer: fakeTokenizer(),
    paymentConfig: () => api.getPaymentConfig(),
    now: () => new Date('2026-12-14T12:00:00Z'),
    newId: () => `id-${++counter}`,
    storage: null,
    ...overrides,
  };
  return { store: createAppStore(deps), deps };
}
