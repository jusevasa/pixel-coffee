import { CreateTransactionCommand } from '@/modules/checkout/application/commands/create-transaction.command';
import { TransactionDetails } from '@/modules/checkout/domain/interfaces/transaction-details.interface';
import { UseCase } from '@/shared/ports/use-case.port';
import { AppError } from '@/shared/types/app-error.types';
import { Result } from '@/shared/types/result.types';

export abstract class CreateTransactionPort extends UseCase<
  CreateTransactionCommand,
  Result<TransactionDetails, AppError>
> {}
