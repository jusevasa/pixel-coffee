import type { Plugin } from 'vuex';
import { CART_STORAGE_KEY, cartSnapshot } from '@/store/persistence/cart-persistence';
import { safeSetItem } from '@/store/persistence/safe-storage';
import type { RootState } from '@/store/types/root-state';

export function createCartPersistencePlugin(storage: Storage | null): Plugin<RootState> {
  return (store) => {
    if (!storage) return;
    store.subscribe((mutation, state) => {
      if (!mutation.type.startsWith('cart/')) return;
      safeSetItem(storage, JSON.stringify(cartSnapshot(state.cart)), CART_STORAGE_KEY);
    });
  };
}
