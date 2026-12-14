import {
  CheckoutRepositories,
  UnitOfWork,
} from '@/modules/checkout/application/ports/out/unit-of-work.port';
import { AppError } from '@/shared/app-error.types';
import { AppErrors } from '@/shared/app-errors';
import { err } from '@/shared/result';
import { Result } from '@/shared/result.types';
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
