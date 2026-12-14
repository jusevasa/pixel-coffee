import { CreateTransactionCommand } from '@/modules/checkout/application/ports/in/create-transaction.command';
import { TransactionDetails } from '@/modules/checkout/domain/records/transaction-details';
import { AppError } from '@/shared/app-error.types';
import { Result } from '@/shared/result.types';
import { UseCase } from '@/shared/use-case';

export interface CreateTransactionPort
  extends UseCase<CreateTransactionCommand, Result<TransactionDetails, AppError>> {}

export const CREATE_TRANSACTION_PORT = Symbol('CREATE_TRANSACTION_PORT');
