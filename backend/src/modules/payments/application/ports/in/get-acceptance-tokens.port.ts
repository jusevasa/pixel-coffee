import { AcceptanceTokens } from '@/modules/payments/domain/acceptance-tokens';
import { UseCase } from '@/shared/ports/use-case.port';
import { AppError } from '@/shared/types/app-error.types';
import { Result } from '@/shared/types/result.types';

export interface GetAcceptanceTokensPort
  extends UseCase<void, Result<AcceptanceTokens, AppError>> {}

export const GET_ACCEPTANCE_TOKENS_PORT = Symbol('GET_ACCEPTANCE_TOKENS_PORT');
