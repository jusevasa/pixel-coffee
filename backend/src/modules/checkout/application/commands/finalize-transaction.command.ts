import { Outcome } from '@/modules/checkout/application/types/finalize-outcome.types';

export interface FinalizeTransactionCommand {
  transactionId: string;
  outcome: Outcome;
}
