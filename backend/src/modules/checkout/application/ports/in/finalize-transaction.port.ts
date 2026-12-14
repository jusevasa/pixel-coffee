import { Outcome } from '@/modules/checkout/application/ports/in/finalize-outcome.types';
import { TransactionDetails } from '@/modules/checkout/domain/records/transaction-details';
import { AppError } from '@/shared/app-error.types';
import { Result } from '@/shared/result.types';
import { UseCase } from '@/shared/use-case';

export interface FinalizeTransactionPort
  extends UseCase<
    { transactionId: string; outcome: Outcome },
    Result<TransactionDetails, AppError>
  > {}

export const FINALIZE_TRANSACTION_PORT = Symbol('FINALIZE_TRANSACTION_PORT');
