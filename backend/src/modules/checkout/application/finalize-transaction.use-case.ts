import { Inject, Injectable } from '@nestjs/common';
import { assignCopies } from '@/modules/checkout/domain/copies';
import { sourcesFor, TransactionStatus } from '@/modules/checkout/domain/transaction-status';
import { GatewayTransaction } from '@/modules/payments/application/payment-gateway.port';
import { AppError } from '@/shared/app-error.types';
import { AppErrors } from '@/shared/app-errors';
import { CLOCK, Clock } from '@/shared/clock.port';
import { andThenAsync, err, ok } from '@/shared/result';
import { Result } from '@/shared/result.types';
import {
  CHECKOUT_STORE,
  CheckoutStore,
  CheckoutTx,
  TransactionDetails,
  TransactionPatch,
  TransactionRecord,
} from './checkout-store.port';

export type Outcome =
  { kind: 'gateway'; result: GatewayTransaction } | { kind: 'rejected' } | { kind: 'expire' };

const OUT_OF_STOCK_AFTER_PAYMENT = 'OUT_OF_STOCK_AFTER_PAYMENT';

@Injectable()
export class FinalizeTransactionUseCase {
  constructor(
    @Inject(CHECKOUT_STORE) private readonly store: CheckoutStore,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  async execute(input: {
    transactionId: string;
    outcome: Outcome;
  }): Promise<Result<TransactionDetails, AppError>> {
    const { transactionId, outcome } = input;
    const now = this.clock.now();
    const applied = await this.store.inTransaction(async (tx) => {
      const current = await tx.lockTransaction(transactionId);
      if (!current) return err(AppErrors.notFound('Transaction'));
      return this.apply(tx, current, outcome, now);
    });
    return andThenAsync(applied, async () => {
      const details = await this.store.findDetails(transactionId);
      return details ? ok(details) : err(AppErrors.notFound('Transaction'));
    });
  }

  private apply(
    tx: CheckoutTx,
    current: TransactionRecord,
    outcome: Outcome,
    now: Date,
  ): Promise<Result<void, AppError>> {
    switch (outcome.kind) {
      case 'rejected':
        return this.cancel(
          tx,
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
          tx,
          current,
          'EXPIRED',
          {
            status: 'EXPIRED',
            statusMessage: 'RESERVATION_EXPIRED',
          },
          now,
        );
      case 'gateway':
        return this.applyGateway(tx, current, outcome.result, now);
    }
  }

  private async applyGateway(
    tx: CheckoutTx,
    current: TransactionRecord,
    result: GatewayTransaction,
    now: Date,
  ): Promise<Result<void, AppError>> {
    if (result.status === 'PENDING') {
      await tx.updateTransaction(current.id, ['PENDING'], { wompiTransactionId: result.id }, now);
      return ok(undefined);
    }
    const patch: TransactionPatch = {
      status: result.status,
      statusMessage: result.statusMessage,
      wompiTransactionId: result.id,
      finalizedAt: now,
    };
    if (result.status === 'APPROVED') return this.approve(tx, current, patch, now);
    return this.cancel(tx, current, result.status, patch, now);
  }

  private async cancel(
    tx: CheckoutTx,
    current: TransactionRecord,
    target: TransactionStatus,
    patch: TransactionPatch,
    now: Date,
  ): Promise<Result<void, AppError>> {
    const updated = await tx.updateTransaction(current.id, sourcesFor(target), patch, now);
    if (!updated) return ok(undefined);
    await tx.releaseStock(current.productId, current.quantity);
    await tx.setDeliveryStatus(current.id, 'CANCELLED', now);
    return ok(undefined);
  }

  private async approve(
    tx: CheckoutTx,
    current: TransactionRecord,
    patch: TransactionPatch,
    now: Date,
  ): Promise<Result<void, AppError>> {
    const product = await tx.lockProduct(current.productId);
    if (!product) return err(AppErrors.notFound('Product'));
    const updated = await tx.updateTransaction(current.id, sourcesFor('APPROVED'), patch, now);
    if (!updated) return ok(undefined);
    if (current.status === 'EXPIRED') {
      const reserved = await tx.reserveStock(current.productId, current.quantity);
      if (!reserved) {
        await tx.updateTransaction(
          current.id,
          ['APPROVED'],
          { needsReview: true, statusMessage: OUT_OF_STOCK_AFTER_PAYMENT },
          now,
        );
        await tx.setDeliveryStatus(current.id, 'CANCELLED', now, OUT_OF_STOCK_AFTER_PAYMENT);
        return ok(undefined);
      }
    }
    const copies = assignCopies({
      nextCopyNumber: product.nextCopyNumber,
      quantity: current.quantity,
      editionSize: product.editionSize,
    });
    if (!copies.ok) return copies;
    await tx.insertAssignedCopies(current.id, current.productId, copies.value);
    await tx.advanceNextCopyNumber(current.productId, current.quantity);
    await tx.setDeliveryStatus(current.id, 'ASSIGNED', now);
    return ok(undefined);
  }
}
