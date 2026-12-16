import { Quote } from '@/modules/checkout/application/ports/in/quote';
import { QuoteInput } from '@/modules/checkout/application/ports/in/quote-input';
import { UseCase } from '@/shared/ports/use-case.port';
import { AppError } from '@/shared/types/app-error.types';
import { Result } from '@/shared/types/result.types';

export interface QuoteTransactionPort extends UseCase<QuoteInput, Result<Quote, AppError>> {}

export const QUOTE_TRANSACTION_PORT = Symbol('QUOTE_TRANSACTION_PORT');
