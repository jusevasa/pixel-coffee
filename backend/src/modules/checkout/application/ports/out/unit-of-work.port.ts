import { CheckoutRepositories } from '@/modules/checkout/application/interfaces/checkout-repositories.interface';
import { AppError } from '@/shared/types/app-error.types';
import { Result } from '@/shared/types/result.types';

export abstract class UnitOfWork {
  abstract run<T>(
    work: (repos: CheckoutRepositories) => Promise<Result<T, AppError>>,
  ): Promise<Result<T, AppError>>;
}
