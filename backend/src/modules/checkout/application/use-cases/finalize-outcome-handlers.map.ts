import { Outcome } from '@/modules/checkout/application/ports/in/finalize-outcome.types';
import { FinalizeContext } from '@/modules/checkout/application/use-cases/finalize-context.types';
import { assignCopies } from '@/modules/checkout/domain/copies';
import { TransactionPatch } from '@/modules/checkout/domain/records/transaction-patch';
import { TransactionStatus } from '@/modules/checkout/domain/transaction-status.types';
import { sourcesFor } from '@/modules/checkout/domain/transaction-transitions.map';
import { GatewayTransaction } from '@/modules/payments/domain/gateway-transaction';
import { AppError } from '@/shared/app-error.types';
import { AppErrors } from '@/shared/app-errors';
import { err, ok } from '@/shared/result';
import { Result } from '@/shared/result.types';

const OUT_OF_STOCK_AFTER_PAYMENT = 'OUT_OF_STOCK_AFTER_PAYMENT';

async function cancel(
  { repos, current, now }: FinalizeContext,
  target: TransactionStatus,
  patch: TransactionPatch,
): Promise<Result<void, AppError>> {
  const updated = await repos.transactions.update(current.id, sourcesFor(target), patch, now);
  if (!updated) return ok(undefined);
  await repos.inventory.releaseStock(current.productId, current.quantity);
  await repos.deliveries.setStatus(current.id, 'CANCELLED', now);
  return ok(undefined);
}

async function approve(
  { repos, current, now }: FinalizeContext,
  patch: TransactionPatch,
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

async function applyGateway(
  ctx: FinalizeContext,
  result: GatewayTransaction,
): Promise<Result<void, AppError>> {
  const { repos, current, now } = ctx;
  if (result.status === 'PENDING') {
    await repos.transactions.update(
      current.id,
      ['PENDING'],
      { gatewayTransactionId: result.id },
      now,
    );
    return ok(undefined);
  }
  const patch: TransactionPatch = {
    status: result.status,
    statusMessage: result.statusMessage,
    gatewayTransactionId: result.id,
    finalizedAt: now,
  };
  if (result.status === 'APPROVED') return approve(ctx, patch);
  return cancel(ctx, result.status, patch);
}

export const FINALIZE_OUTCOME_HANDLERS: {
  [K in Outcome['kind']]: (
    ctx: FinalizeContext,
    outcome: Extract<Outcome, { kind: K }>,
  ) => Promise<Result<void, AppError>>;
} = {
  rejected: (ctx) =>
    cancel(ctx, 'ERROR', {
      status: 'ERROR',
      statusMessage: 'PAYMENT_REJECTED',
      finalizedAt: ctx.now,
    }),
  expire: (ctx) =>
    cancel(ctx, 'EXPIRED', {
      status: 'EXPIRED',
      statusMessage: 'RESERVATION_EXPIRED',
    }),
  gateway: (ctx, outcome) => applyGateway(ctx, outcome.result),
};

type OutcomeHandler = (ctx: FinalizeContext, outcome: Outcome) => Promise<Result<void, AppError>>;

export function applyOutcome(
  ctx: FinalizeContext,
  outcome: Outcome,
): Promise<Result<void, AppError>> {
  const handler = FINALIZE_OUTCOME_HANDLERS[outcome.kind] as OutcomeHandler;
  return handler(ctx, outcome);
}
