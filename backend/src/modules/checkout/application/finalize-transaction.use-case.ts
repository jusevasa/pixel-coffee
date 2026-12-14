import { Inject, Injectable } from '@nestjs/common';
import {
  TRANSACTION_REPOSITORY,
  TransactionRepository,
} from '@/modules/checkout/application/ports/out/transaction.repository.port';
import {
  CheckoutRepositories,
  UNIT_OF_WORK,
  UnitOfWork,
} from '@/modules/checkout/application/ports/out/unit-of-work.port';
import { assignCopies } from '@/modules/checkout/domain/copies';
import { TransactionRecord } from '@/modules/checkout/domain/records/transaction.record';
import { TransactionDetails } from '@/modules/checkout/domain/records/transaction-details';
import { TransactionPatch } from '@/modules/checkout/domain/records/transaction-patch';
import { sourcesFor, TransactionStatus } from '@/modules/checkout/domain/transaction-status';
import { GatewayTransaction } from '@/modules/payments/domain/gateway-transaction';
import { AppError } from '@/shared/app-error.types';
import { AppErrors } from '@/shared/app-errors';
import { CLOCK, Clock } from '@/shared/clock.port';
import { andThenAsync, err, ok } from '@/shared/result';
import { Result } from '@/shared/result.types';

export type Outcome =
  { kind: 'gateway'; result: GatewayTransaction } | { kind: 'rejected' } | { kind: 'expire' };

const OUT_OF_STOCK_AFTER_PAYMENT = 'OUT_OF_STOCK_AFTER_PAYMENT';

@Injectable()
export class FinalizeTransactionUseCase {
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
    const applied = await this.unitOfWork.run(async (repos) => {
      const current = await repos.transactions.lock(transactionId);
      if (!current) return err(AppErrors.notFound('Transaction'));
      return this.apply(repos, current, outcome, now);
    });
    return andThenAsync(applied, async () => {
      const details = await this.transactions.findDetails(transactionId);
      return details ? ok(details) : err(AppErrors.notFound('Transaction'));
    });
  }

  private apply(
    repos: CheckoutRepositories,
    current: TransactionRecord,
    outcome: Outcome,
    now: Date,
  ): Promise<Result<void, AppError>> {
    switch (outcome.kind) {
      case 'rejected':
        return this.cancel(
          repos,
          current,
          'ERROR',
          {
            status: 'ERROR',
            statusMessage: 'PAYMENT_REJECTED',
            finalizedAt: now,
          },
          now,
        );
      case 'expire':
        return this.cancel(
          repos,
          current,
          'EXPIRED',
          {
            status: 'EXPIRED',
            statusMessage: 'RESERVATION_EXPIRED',
          },
          now,
        );
      case 'gateway':
        return this.applyGateway(repos, current, outcome.result, now);
    }
  }

  private async applyGateway(
    repos: CheckoutRepositories,
    current: TransactionRecord,
    result: GatewayTransaction,
    now: Date,
  ): Promise<Result<void, AppError>> {
    if (result.status === 'PENDING') {
      await repos.transactions.update(
        current.id,
        ['PENDING'],
        { wompiTransactionId: result.id },
        now,
      );
      return ok(undefined);
    }
    const patch: TransactionPatch = {
      status: result.status,
      statusMessage: result.statusMessage,
      wompiTransactionId: result.id,
      finalizedAt: now,
    };
    if (result.status === 'APPROVED') return this.approve(repos, current, patch, now);
    return this.cancel(repos, current, result.status, patch, now);
  }

  private async cancel(
    repos: CheckoutRepositories,
    current: TransactionRecord,
    target: TransactionStatus,
    patch: TransactionPatch,
    now: Date,
  ): Promise<Result<void, AppError>> {
    const updated = await repos.transactions.update(current.id, sourcesFor(target), patch, now);
    if (!updated) return ok(undefined);
    await repos.inventory.releaseStock(current.productId, current.quantity);
    await repos.deliveries.setStatus(current.id, 'CANCELLED', now);
    return ok(undefined);
  }

  private async approve(
    repos: CheckoutRepositories,
    current: TransactionRecord,
    patch: TransactionPatch,
    now: Date,
  ): Promise<Result<void, AppError>> {
    const product = await repos.inventory.lockProduct(current.productId);
    if (!product) return err(AppErrors.notFound('Product'));
    const updated = await repos.transactions.update(current.id, sourcesFor('APPROVED'), patch, now);
    if (!updated) return ok(undefined);
    if (current.status === 'EXPIRED') {
      const reserved = await repos.inventory.reserveStock(current.productId, current.quantity);
      if (!reserved) {
        await repos.transactions.update(
          current.id,
          ['APPROVED'],
          { needsReview: true, statusMessage: OUT_OF_STOCK_AFTER_PAYMENT },
          now,
        );
        await repos.deliveries.setStatus(current.id, 'CANCELLED', now, OUT_OF_STOCK_AFTER_PAYMENT);
        return ok(undefined);
      }
    }
    const copies = assignCopies({
      nextCopyNumber: product.nextCopyNumber,
      quantity: current.quantity,
      editionSize: product.editionSize,
    });
    if (!copies.ok) return copies;
    await repos.inventory.insertAssignedCopies(current.id, current.productId, copies.value);
    await repos.inventory.advanceNextCopyNumber(current.productId, current.quantity);
    await repos.deliveries.setStatus(current.id, 'ASSIGNED', now);
    return ok(undefined);
  }
}
