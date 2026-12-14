import { fakeApi } from '@tests/support/factories/api.fake';
import { fakeWompi } from '@tests/support/factories/wompi.fake';
import { createAppStore } from '@/store';
import type { StoreDeps } from '@/store/types/store-deps';

export function aStore(overrides: Partial<StoreDeps> = {}) {
  let counter = 0;
  const deps: StoreDeps = {
    api: fakeApi(),
    wompi: fakeWompi(),
    now: () => new Date('2026-12-14T12:00:00Z'),
    newId: () => `id-${++counter}`,
    storage: null,
    ...overrides,
  };
  return { store: createAppStore(deps), deps };
}
