import type { Plugin, Store } from 'vuex';
import { adoptableGuard } from '@/store/persistence/adoptable-guard';
import { CART_STORAGE_KEY, readPersistedCart } from '@/store/persistence/cart-persistence';
import { STORAGE_KEY } from '@/store/persistence/persistence.constants';
import { readPersisted } from '@/store/persistence/read-persisted';
import type { RootState } from '@/store/types/root-state';

type SyncHandler = (store: Store<RootState>, value: string | null, now: Date) => void;

function hydrateCart(store: Store<RootState>, value: string | null, now: Date): void {
  if (store.state.payment.payAttempted) return;
  store.commit('HYDRATE_CART', readPersistedCart(value, now) ?? []);
}

function adoptGuard(store: Store<RootState>, value: string | null, now: Date): void {
  const restored = readPersisted(value, now);
  if (!restored) return;
  const guard = adoptableGuard(store.state.payment, restored.payment);
  if (guard) store.commit('ADOPT_PAYMENT_GUARD', guard);
}

const HANDLERS: Readonly<Record<string, SyncHandler>> = {
  [CART_STORAGE_KEY]: hydrateCart,
  [STORAGE_KEY]: adoptGuard,
};

export function createCrossTabSyncPlugin(
  storage: Storage | null,
  events: EventTarget | null,
  now: () => Date,
): Plugin<RootState> {
  return (store) => {
    if (!storage || !events) return;
    events.addEventListener('storage', (event) => {
      const { key, newValue } = event as StorageEvent;
      const handler = key === null ? undefined : HANDLERS[key];
      handler?.(store, newValue, now());
    });
  };
}
