import type { DeliveryInput } from '@/domain/delivery/delivery.types';
import type { TransactionStatus } from '@/services/types/transaction-status.types';
import type { CardMeta, CheckoutStep } from '@/store/types/checkout-state';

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
