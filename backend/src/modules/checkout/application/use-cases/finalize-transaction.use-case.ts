import { Inject, Injectable } from '@nestjs/common';
import { Outcome } from '@/modules/checkout/application/ports/in/finalize-outcome.types';
import { FinalizeTransactionPort } from '@/modules/checkout/application/ports/in/finalize-transaction.port';
import {
  TRANSACTION_REPOSITORY,
  TransactionRepository,
} from '@/modules/checkout/application/ports/out/transaction.repository.port';
import {
  UNIT_OF_WORK,
  UnitOfWork,
} from '@/modules/checkout/application/ports/out/unit-of-work.port';
import { FinalizeContext } from '@/modules/checkout/application/use-cases/finalize-context.types';
import { FINALIZE_OUTCOME_HANDLERS } from '@/modules/checkout/application/use-cases/finalize-outcome-handlers.map';
import { TransactionDetails } from '@/modules/checkout/domain/records/transaction-details';
import { AppError } from '@/shared/app-error.types';
import { AppErrors } from '@/shared/app-errors';
import { CLOCK, Clock } from '@/shared/clock.port';
import { andThenAsync, err, ok } from '@/shared/result';
import { Result } from '@/shared/result.types';

type OutcomeHandler = (ctx: FinalizeContext, outcome: Outcome) => Promise<Result<void, AppError>>;

@Injectable()
export class FinalizeTransactionUseCase implements FinalizeTransactionPort {
  constructor(
    @Inject(TRANSACTION_REPOSITORY) private readonly transactions: TransactionRepository,
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async execute(input: {
    transactionId: string;
    outcome: Outcome;
  }): Promise<Result<TransactionDetails, AppError>> {
    const { transactionId, outcome } = input;
    const now = this.clock.now();
    const handler = FINALIZE_OUTCOME_HANDLERS[outcome.kind] as OutcomeHandler;
    const applied = await this.unitOfWork.run(async (repos) => {
      const current = await repos.transactions.lock(transactionId);
      if (!current) return err(AppErrors.notFound('Transaction'));
      return handler({ repos, current, now }, outcome);
    });
    return andThenAsync(applied, async () => {
      const details = await this.transactions.findDetails(transactionId);
      return details ? ok(details) : err(AppErrors.notFound('Transaction'));
    });
  }
}
