import { TransactionDetails } from '@/modules/checkout/domain/records/transaction-details';
import { AppError } from '@/shared/app-error.types';
import { Result } from '@/shared/result.types';
import { UseCase } from '@/shared/use-case';

export interface GetTransactionPort extends UseCase<string, Result<TransactionDetails, AppError>> {}

export const GET_TRANSACTION_PORT = Symbol('GET_TRANSACTION_PORT');
