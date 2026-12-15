import type { Store } from 'vuex';
import type { CartActions } from '@/store/modules/cart/actions';
import type { CartGetters } from '@/store/modules/cart/getters';
import type { CartMutations } from '@/store/modules/cart/mutations';
import type { CatalogActions } from '@/store/modules/catalog/actions';
import type { CatalogGetters } from '@/store/modules/catalog/getters';
import type { CatalogMutations } from '@/store/modules/catalog/mutations';
import type { CheckoutActions } from '@/store/modules/checkout/actions';
import type { CardActions } from '@/store/modules/checkout/card/actions';
import type { CardGetters } from '@/store/modules/checkout/card/getters';
import type { CardMutations } from '@/store/modules/checkout/card/mutations';
import type { CheckoutGetters } from '@/store/modules/checkout/getters';
import type { CheckoutMutations } from '@/store/modules/checkout/mutations';
import type { PaymentActions } from '@/store/modules/payment/actions';
import type { PaymentGetters } from '@/store/modules/payment/getters';
import type { PaymentMutations } from '@/store/modules/payment/mutations';
import type { SearchActions } from '@/store/modules/search/actions';
import type { SearchMutations } from '@/store/modules/search/mutations';
import type { UiActions } from '@/store/modules/ui/actions';
import type { UiMutations } from '@/store/modules/ui/mutations';
import type { RootMutations } from '@/store/persistence/cross-tab.mutations';
import type { RootState } from '@/store/types/root-state';
import type { DispatchResult, Namespaced } from '@/store/types/store-helpers';

export type AppGetters = Namespaced<'catalog', CatalogGetters> &
  Namespaced<'cart', CartGetters> &
  Namespaced<'checkout', CheckoutGetters> &
  Namespaced<'checkout/card', CardGetters> &
  Namespaced<'payment', PaymentGetters>;

export type AppMutations = RootMutations &
  Namespaced<'ui', UiMutations> &
  Namespaced<'search', SearchMutations> &
  Namespaced<'catalog', CatalogMutations> &
  Namespaced<'cart', CartMutations> &
  Namespaced<'checkout', CheckoutMutations> &
  Namespaced<'checkout/card', CardMutations> &
  Namespaced<'payment', PaymentMutations>;

export type AppActions = Namespaced<'ui', UiActions> &
  Namespaced<'search', SearchActions> &
  Namespaced<'catalog', CatalogActions> &
  Namespaced<'cart', CartActions> &
  Namespaced<'checkout', CheckoutActions> &
  Namespaced<'checkout/card', CardActions> &
  Namespaced<'payment', PaymentActions>;

export type AppStore = Omit<Store<RootState>, 'getters' | 'commit' | 'dispatch'> & {
  readonly getters: Readonly<AppGetters>;
  commit<K extends keyof AppMutations>(type: K, ...args: Parameters<AppMutations[K]>): void;
  dispatch<K extends keyof AppActions>(
    type: K,
    ...args: Parameters<AppActions[K]>
  ): DispatchResult<AppActions[K]>;
};
