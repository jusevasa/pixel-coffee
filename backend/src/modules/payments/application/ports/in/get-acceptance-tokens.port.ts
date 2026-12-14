import { AcceptanceTokens } from '@/modules/payments/domain/acceptance-tokens';
import { AppError } from '@/shared/app-error.types';
import { Result } from '@/shared/result.types';
import { UseCase } from '@/shared/use-case';

export interface GetAcceptanceTokensPort
  extends UseCase<void, Result<AcceptanceTokens, AppError>> {}

export const GET_ACCEPTANCE_TOKENS_PORT = Symbol('GET_ACCEPTANCE_TOKENS_PORT');
