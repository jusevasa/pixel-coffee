import type { CardBrand, CardField } from '@/domain/card';
import type { DeliveryField, DeliveryInput, FieldErrors } from '@/domain/delivery';
import type { ApiClient } from '@/services/api';
import type {
  AcceptanceTokens,
  DeliveryOptions,
  Product,
  Quote,
  TransactionStatus,
  TransactionView,
} from '@/services/types';
import type { WompiClient } from '@/services/wompi';

export interface StoreDeps {
  api: ApiClient;
  wompi: WompiClient;
  now: () => Date;
  newId: () => string;
  storage: Storage | null;
}

export type CatalogStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface CatalogState {
  products: Product[];
  current: Product | null;
  delivery: DeliveryOptions | null;
  status: CatalogStatus;
  error: string | null;
  notFound: boolean;
}

export type DetailsTab = 'card' | 'delivery';

export interface UiState {
  detailsOpen: boolean;
  detailsTab: DetailsTab;
  shippingOpen: boolean;
  pendingNotice: string | null;
}

export type CheckoutStep = 'product' | 'details' | 'summary' | 'result';

export interface CardMeta {
  brand: CardBrand;
  last4: string;
  installments: number;
}

export interface CheckoutState {
  productId: string | null;
  slug: string | null;
  quantity: number;
  step: CheckoutStep;
  delivery: DeliveryInput;
  deliveryTouched: Partial<Record<DeliveryField, boolean>>;
  deliverySubmitted: boolean;
  serverErrors: FieldErrors<DeliveryField>;
  cardMeta: CardMeta | null;
  quote: Quote | null;
  quoteError: string | null;
}

export interface CardState {
  number: string;
  holder: string;
  expiry: string;
  cvc: string;
  installments: number;
  touched: Partial<Record<CardField, boolean>>;
  submitted: boolean;
}

export type PaymentPolling = 'idle' | 'polling' | 'timeout' | 'error' | 'notFound';
export type PaymentBusy = 'tokenizing' | 'paying';

export interface PaymentState {
  acceptance: AcceptanceTokens | null;
  cardToken: string | null;
  idempotencyKey: string | null;
  transactionId: string | null;
  reference: string | null;
  status: TransactionStatus | null;
  transaction: TransactionView | null;
  polling: PaymentPolling;
  busy: PaymentBusy | null;
  error: string | null;
  payAttempted: boolean;
}

export interface RootState {
  catalog: CatalogState;
  ui: UiState;
  checkout: CheckoutState & { card: CardState };
  payment: PaymentState;
}

export interface PersistedState {
  version: 1;
  savedAt: string;
  checkout: {
    productId: string | null;
    slug: string | null;
    quantity: number;
    step: CheckoutStep;
    delivery: DeliveryInput;
    cardMeta: CardMeta | null;
  };
  payment: {
    cardToken: string | null;
    idempotencyKey: string | null;
    transactionId: string | null;
    reference: string | null;
    status: TransactionStatus | null;
    payAttempted: boolean;
  };
}

export type RestoredState = Pick<PersistedState, 'checkout' | 'payment'>;
