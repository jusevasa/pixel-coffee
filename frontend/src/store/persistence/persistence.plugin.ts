import type { Plugin } from 'vuex';
import { persistedSnapshot } from '@/store/persistence/persisted-snapshot';
import { safeSetItem } from '@/store/persistence/safe-storage';
import type { RootState } from '@/store/types/root-state';

const SKIPPED_PREFIXES = ['checkout/card/', 'cart/'];

export function createPersistencePlugin(
  storage: Storage | null,
  now: () => Date,
): Plugin<RootState> {
  return (store) => {
    if (!storage) return;
    store.subscribe((mutation, state) => {
      if (SKIPPED_PREFIXES.some((prefix) => mutation.type.startsWith(prefix))) return;
      safeSetItem(storage, JSON.stringify(persistedSnapshot(state, now())));
    });
  };
}
