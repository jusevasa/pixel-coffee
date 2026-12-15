import { Inject, Injectable } from '@nestjs/common';
import { Outcome } from '@/modules/checkout/application/ports/in/finalize-outcome.types';
import { FinalizeTransactionPort } from '@/modules/checkout/application/ports/in/finalize-transaction.port';
import {
  TRANSACTION_READER,
  TransactionReader,
} from '@/modules/checkout/application/ports/out/transaction-reader.port';
import {
  UNIT_OF_WORK,
  UnitOfWork,
} from '@/modules/checkout/application/ports/out/unit-of-work.port';
import { applyOutcome } from '@/modules/checkout/application/use-cases/finalize-outcome-handlers.map';
import { TransactionDetails } from '@/modules/checkout/domain/records/transaction-details';
import { AppError } from '@/shared/app-error.types';
import { AppErrors } from '@/shared/app-errors';
import { CLOCK, Clock } from '@/shared/clock.port';
import { andThenAsync, err, ok } from '@/shared/result';
import { Result } from '@/shared/result.types';

@Injectable()
export class FinalizeTransactionUseCase implements FinalizeTransactionPort {
  constructor(
    @Inject(TRANSACTION_READER) private readonly transactions: TransactionReader,
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async execute(input: {
    transactionId: string;
    outcome: Outcome;
  }): Promise<Result<TransactionDetails, AppError>> {
    const { transactionId, outcome } = input;
    const now = this.clock.now();
    const applied = await this.unitOfWork.run(async (repos) => {
      const current = await repos.transactions.lock(transactionId);
      if (!current) return err(AppErrors.notFound('Transaction'));
      return applyOutcome({ repos, current, now }, outcome);
    });
    return andThenAsync(applied, async () => {
      const details = await this.transactions.findDetails(transactionId);
      return details ? ok(details) : err(AppErrors.notFound('Transaction'));
    });
  }
}
