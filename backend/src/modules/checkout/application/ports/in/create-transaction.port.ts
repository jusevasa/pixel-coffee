import { CreateTransactionCommand } from '@/modules/checkout/application/ports/in/create-transaction.command';
import { TransactionDetails } from '@/modules/checkout/domain/interfaces/transaction-details.interface';
import { UseCase } from '@/shared/ports/use-case.port';
import { AppError } from '@/shared/types/app-error.types';
import { Result } from '@/shared/types/result.types';

export interface CreateTransactionPort
  extends UseCase<CreateTransactionCommand, Result<TransactionDetails, AppError>> {}

export const CREATE_TRANSACTION_PORT = Symbol('CREATE_TRANSACTION_PORT');
