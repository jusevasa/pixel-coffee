import type { CartState } from '@/store/modules/cart/state';
import type { CatalogState } from '@/store/modules/catalog/state';
import type { CardState } from '@/store/modules/checkout/card/state';
import type { CheckoutState } from '@/store/modules/checkout/state';
import type { PaymentState } from '@/store/modules/payment/state';
import type { SearchState } from '@/store/modules/search/state';
import type { UiState } from '@/store/modules/ui/state';

export interface RootState {
  catalog: CatalogState;
  ui: UiState;
  checkout: CheckoutState & { card: CardState };
  payment: PaymentState;
  cart: CartState;
  search: SearchState;
}
