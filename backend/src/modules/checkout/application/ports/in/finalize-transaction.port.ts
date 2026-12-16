import { Outcome } from '@/modules/checkout/application/ports/in/finalize-outcome.types';
import { TransactionDetails } from '@/modules/checkout/domain/interfaces/transaction-details.interface';
import { UseCase } from '@/shared/ports/use-case.port';
import { AppError } from '@/shared/types/app-error.types';
import { Result } from '@/shared/types/result.types';

export interface FinalizeTransactionPort
  extends UseCase<
    { transactionId: string; outcome: Outcome },
    Result<TransactionDetails, AppError>
  > {}

export const FINALIZE_TRANSACTION_PORT = Symbol('FINALIZE_TRANSACTION_PORT');
