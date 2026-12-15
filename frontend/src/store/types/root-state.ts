import type { CartState } from '@/store/modules/cart/state';
import type { CatalogState } from '@/store/modules/catalog/state';
import type { SearchState } from '@/store/modules/search/state';
import type { UiState } from '@/store/modules/ui/state';
import type { CardState } from '@/store/types/card-state';
import type { CheckoutState } from '@/store/types/checkout-state';
import type { PaymentState } from '@/store/types/payment-state';

export interface RootState {
  catalog: CatalogState;
  ui: UiState;
  checkout: CheckoutState & { card: CardState };
  payment: PaymentState;
  cart: CartState;
  search: SearchState;
}
