import { CheckoutRepositories } from '@/modules/checkout/application/interfaces/checkout-repositories.interface';
import { UnitOfWork } from '@/modules/checkout/application/ports/out/unit-of-work.port';
import { AppErrors } from '@/shared/errors/app-errors';
import { AppError } from '@/shared/types/app-error.types';
import { Result } from '@/shared/types/result.types';
import { err } from '@/shared/utils/result';
import { DuplicateIdempotencyKey } from './duplicate-idempotency-key.error';
import { fakeCheckoutRepositories } from './fake-checkout-repositories';
import { InMemoryCheckoutDb } from './in-memory-checkout-db';

export class FakeUnitOfWork implements UnitOfWork {
  constructor(private readonly db: InMemoryCheckoutDb) {}

  run<T>(
    work: (repos: CheckoutRepositories) => Promise<Result<T, AppError>>,
  ): Promise<Result<T, AppError>> {
    return this.db.exclusive(() => this.runExclusive(work));
  }

  private async runExclusive<T>(
    work: (repos: CheckoutRepositories) => Promise<Result<T, AppError>>,
  ): Promise<Result<T, AppError>> {
    const snapshot = this.db.snapshot();
    try {
      const result = await work(fakeCheckoutRepositories(this.db));
      if (!result.ok) this.db.restore(snapshot);
      return result;
    } catch (error) {
      this.db.restore(snapshot);
      if (error instanceof DuplicateIdempotencyKey) {
        return err(AppErrors.conflict('DUPLICATE_IDEMPOTENCY_KEY'));
      }
      throw error;
    }
  }
}
