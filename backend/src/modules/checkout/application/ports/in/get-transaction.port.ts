import { GetTransactionQuery } from '@/modules/checkout/application/queries/get-transaction.query';
import { TransactionDetails } from '@/modules/checkout/domain/interfaces/transaction-details.interface';
import { UseCase } from '@/shared/ports/use-case.port';
import { AppError } from '@/shared/types/app-error.types';
import { Result } from '@/shared/types/result.types';

export abstract class GetTransactionPort extends UseCase<
  GetTransactionQuery,
  Result<TransactionDetails, AppError>
> {}
