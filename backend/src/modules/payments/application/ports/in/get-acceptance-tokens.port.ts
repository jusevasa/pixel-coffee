import { AcceptanceTokens } from '@/modules/payments/domain/interfaces/acceptance-tokens.interface';
import { UseCase } from '@/shared/ports/use-case.port';
import { AppError } from '@/shared/types/app-error.types';
import { Result } from '@/shared/types/result.types';

export abstract class GetAcceptanceTokensPort extends UseCase<
  void,
  Result<AcceptanceTokens, AppError>
> {}
