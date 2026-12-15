import type { DeliveryInput } from '@/domain/delivery/delivery.types';
import type { Quote } from '@/services/types/quote';
import type { TransactionStatus } from '@/services/types/transaction-status.types';
import type { CardMeta, CheckoutState } from '@/store/modules/checkout/state';
import type { PayStep } from '@/store/types/pay-step';

export interface PersistedState {
  version: 2;
  savedAt: string;
  checkout: {
    step: PayStep;
    completed: CheckoutState['completed'];
    delivery: DeliveryInput;
    acceptedTerms: boolean;
    cardMeta: CardMeta | null;
    quote: Quote | null;
    quotedFor: string | null;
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

export type RestoredState = {
  checkout: Partial<PersistedState['checkout']>;
  payment: Partial<PersistedState['payment']>;
};
