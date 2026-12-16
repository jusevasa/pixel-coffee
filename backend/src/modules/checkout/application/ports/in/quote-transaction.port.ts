import { QuoteDto } from '@/modules/checkout/application/dtos/quote.dto';
import { QuoteTransactionQuery } from '@/modules/checkout/application/queries/quote-transaction.query';
import { UseCase } from '@/shared/ports/use-case.port';
import { AppError } from '@/shared/types/app-error.types';
import { Result } from '@/shared/types/result.types';

export abstract class QuoteTransactionPort extends UseCase<
  QuoteTransactionQuery,
  Result<QuoteDto, AppError>
> {}
