import { Injectable } from '@nestjs/common';
import { FinalizeTransactionCommand } from '@/modules/checkout/application/commands/finalize-transaction.command';
import { applyOutcome } from '@/modules/checkout/application/maps/finalize-outcome-handlers.map';
import { FinalizeTransactionPort } from '@/modules/checkout/application/ports/in/finalize-transaction.port';
import { TransactionReader } from '@/modules/checkout/application/ports/out/readers/transaction.reader.port';
import { UnitOfWork } from '@/modules/checkout/application/ports/out/unit-of-work.port';
import { TransactionDetails } from '@/modules/checkout/domain/interfaces/transaction-details.interface';
import { AppErrors } from '@/shared/errors/app-errors';
import { Clock } from '@/shared/ports/clock.port';
import { AppError } from '@/shared/types/app-error.types';
import { Result } from '@/shared/types/result.types';
import { andThenAsync, err, ok } from '@/shared/utils/result';

@Injectable()
export class FinalizeTransactionUseCase implements FinalizeTransactionPort {
  constructor(
    private readonly transactions: TransactionReader,
    private readonly unitOfWork: UnitOfWork,
    private readonly clock: Clock,
  ) {}

  async execute(
    command: FinalizeTransactionCommand,
  ): Promise<Result<TransactionDetails, AppError>> {
    const { transactionId, outcome } = command;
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
