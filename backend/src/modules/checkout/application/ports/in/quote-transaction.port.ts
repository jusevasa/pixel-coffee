import { Quote } from '@/modules/checkout/application/ports/in/quote';
import { QuoteInput } from '@/modules/checkout/application/ports/in/quote-input';
import { AppError } from '@/shared/app-error.types';
import { Result } from '@/shared/result.types';
import { UseCase } from '@/shared/use-case';

export interface QuoteTransactionPort extends UseCase<QuoteInput, Result<Quote, AppError>> {}

export const QUOTE_TRANSACTION_PORT = Symbol('QUOTE_TRANSACTION_PORT');
