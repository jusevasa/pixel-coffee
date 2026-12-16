import { TransactionDetails } from '@/modules/checkout/domain/interfaces/transaction-details.interface';
import { UseCase } from '@/shared/ports/use-case.port';
import { AppError } from '@/shared/types/app-error.types';
import { Result } from '@/shared/types/result.types';

export interface GetTransactionPort extends UseCase<string, Result<TransactionDetails, AppError>> {}

export const GET_TRANSACTION_PORT = Symbol('GET_TRANSACTION_PORT');
