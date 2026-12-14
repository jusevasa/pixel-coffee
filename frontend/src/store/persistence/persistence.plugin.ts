import type { Plugin } from 'vuex';
import { persistedSnapshot } from '@/store/persistence/persisted-snapshot';
import { safeSetItem } from '@/store/persistence/safe-storage';
import type { RootState } from '@/store/types/root-state';

export function createPersistencePlugin(
  storage: Storage | null,
  now: () => Date,
): Plugin<RootState> {
  return (store) => {
    if (!storage) return;
    store.subscribe((mutation, state) => {
      if (mutation.type.startsWith('checkout/card/')) return;
      safeSetItem(storage, JSON.stringify(persistedSnapshot(state, now())));
    });
  };
}
