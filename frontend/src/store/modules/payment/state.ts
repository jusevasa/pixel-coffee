import type { AcceptanceTokens } from '@/services/types/acceptance-tokens';
import type { TransactionStatus } from '@/services/types/transaction-status.types';
import type { TransactionView } from '@/services/types/transaction-view';

export type PaymentPolling = 'idle' | 'polling' | 'timeout' | 'error' | 'notFound';
export type PaymentBusy = 'tokenizing' | 'paying';

export interface PaymentState {
  acceptance: AcceptanceTokens | null;
  providerName: string | null;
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
  confirming: boolean;
}

export function initialPaymentState(): PaymentState {
  return {
    acceptance: null,
    providerName: null,
    cardToken: null,
    idempotencyKey: null,
    transactionId: null,
    reference: null,
    status: null,
    transaction: null,
    polling: 'idle',
    busy: null,
    error: null,
    payAttempted: false,
    confirming: false,
  };
}
