import type { Plugin } from 'vuex';
import { persistedSnapshot } from '@/store/persistence/persisted-snapshot';
import { safeSetItem } from '@/store/persistence/safe-storage';
import type { RootState } from '@/store/types/root-state';

const FLOW_PREFIXES = ['checkout/', 'payment/'];
const SKIPPED_PREFIX = 'checkout/card/';

function changesFlow(type: string): boolean {
  return (
    FLOW_PREFIXES.some((prefix) => type.startsWith(prefix)) && !type.startsWith(SKIPPED_PREFIX)
  );
}

export function createPersistencePlugin(
  storage: Storage | null,
  now: () => Date,
): Plugin<RootState> {
  return (store) => {
    if (!storage) return;
    store.subscribe((mutation, state) => {
      if (!changesFlow(mutation.type)) return;
      safeSetItem(storage, JSON.stringify(persistedSnapshot(state, now())));
    });
  };
}
