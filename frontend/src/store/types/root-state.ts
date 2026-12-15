import type { CardState } from '@/store/types/card-state';
import type { CartState } from '@/store/types/cart-state';
import type { CatalogState } from '@/store/types/catalog-state';
import type { CheckoutState } from '@/store/types/checkout-state';
import type { PaymentState } from '@/store/types/payment-state';
import type { SearchState } from '@/store/types/search-state';
import type { UiState } from '@/store/types/ui-state';

export interface RootState {
  catalog: CatalogState;
  ui: UiState;
  checkout: CheckoutState & { card: CardState };
  payment: PaymentState;
  cart: CartState;
  search: SearchState;
}
