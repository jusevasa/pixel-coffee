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
import { TransactionDetails } from '@/modules/checkout/domain/interfaces/transaction-details.interface';
import { AppErrors } from '@/shared/errors/app-errors';
import { Clock } from '@/shared/ports/clock.port';
import { AppError } from '@/shared/types/app-error.types';
import { Result } from '@/shared/types/result.types';
import { andThenAsync, err, ok } from '@/shared/utils/result';

@Injectable()
export class FinalizeTransactionUseCase implements FinalizeTransactionPort {
  constructor(
    @Inject(TRANSACTION_READER) private readonly transactions: TransactionReader,
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    private readonly clock: Clock,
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
