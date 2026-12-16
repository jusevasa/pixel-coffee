import { RefreshTransactionCommand } from '@/modules/checkout/application/commands/refresh-transaction.command';
import { TransactionDetails } from '@/modules/checkout/domain/interfaces/transaction-details.interface';
import { UseCase } from '@/shared/ports/use-case.port';
import { AppError } from '@/shared/types/app-error.types';
import { Result } from '@/shared/types/result.types';

export abstract class RefreshTransactionPort extends UseCase<
  RefreshTransactionCommand,
  Result<TransactionDetails, AppError>
> {}
