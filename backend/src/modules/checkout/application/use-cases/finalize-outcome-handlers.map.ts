import { ProductRecord } from '@/modules/catalog/domain/product';
import { Outcome } from '@/modules/checkout/application/ports/in/finalize-outcome.types';
import { FinalizeContext } from '@/modules/checkout/application/use-cases/finalize-context.types';
import { assignCopies } from '@/modules/checkout/domain/copies';
import { TransactionItemRecord } from '@/modules/checkout/domain/records/transaction-item.record';
import { TransactionPatch } from '@/modules/checkout/domain/records/transaction-patch';
import { TransactionStatus } from '@/modules/checkout/domain/transaction-status.types';
import { sourcesFor } from '@/modules/checkout/domain/transaction-transitions.map';
import { GatewayTransaction } from '@/modules/payments/domain/gateway-transaction';
import { AppError } from '@/shared/app-error.types';
import { AppErrors } from '@/shared/app-errors';
import { err, ok } from '@/shared/result';
import { Result } from '@/shared/result.types';

const OUT_OF_STOCK_AFTER_PAYMENT = 'OUT_OF_STOCK_AFTER_PAYMENT';

function withProducts(items: readonly TransactionItemRecord[], products: readonly ProductRecord[]) {
  return products.flatMap((product) =>
    items.filter((item) => item.productId === product.id).map((item) => ({ item, product })),
  );
}

type ItemLine = ReturnType<typeof withProducts>[number];

async function cancel(
  { repos, current, now }: FinalizeContext,
  target: TransactionStatus,
  patch: TransactionPatch,
): Promise<Result<void, AppError>> {
  const updated = await repos.transactions.update(current.id, sourcesFor(target), patch, now);
  if (!updated) return ok(undefined);
  for (const item of await repos.transactions.findItems(current.id)) {
    await repos.inventory.releaseStock(item.productId, item.quantity);
  }
  await repos.deliveries.setStatus(current.id, 'CANCELLED', now);
  return ok(undefined);
}

async function sendToReview({
  repos,
  current,
  now,
}: FinalizeContext): Promise<Result<void, AppError>> {
  await repos.transactions.update(
    current.id,
    ['APPROVED'],
    { needsReview: true, statusMessage: OUT_OF_STOCK_AFTER_PAYMENT },
    now,
  );
  await repos.deliveries.setStatus(current.id, 'CANCELLED', now, OUT_OF_STOCK_AFTER_PAYMENT);
  return ok(undefined);
}

async function reserveAll(
  { repos }: FinalizeContext,
  lines: readonly ItemLine[],
): Promise<Result<void, AppError>> {
  for (const { item, product } of lines) {
    const reserved = await repos.inventory.reserveStock(item.productId, item.quantity);
    if (!reserved) {
      return err(
        AppErrors.outOfStock([
          { productId: item.productId, requested: item.quantity, available: product.stock },
        ]),
      );
    }
  }
  return ok(undefined);
}

async function assignAll(
  { repos, current, now }: FinalizeContext,
  lines: readonly ItemLine[],
): Promise<Result<void, AppError>> {
  for (const { item, product } of lines) {
    const copies = assignCopies({
      nextCopyNumber: product.nextCopyNumber,
      quantity: item.quantity,
      editionSize: product.editionSize,
    });
    if (!copies.ok) return copies;
    await repos.inventory.insertAssignedCopies(item.id, item.productId, copies.value);
    await repos.inventory.advanceNextCopyNumber(item.productId, item.quantity);
  }
  await repos.deliveries.setStatus(current.id, 'ASSIGNED', now);
  return ok(undefined);
}

async function approve(
  ctx: FinalizeContext,
  patch: TransactionPatch,
): Promise<Result<void, AppError>> {
  const { repos, current, now } = ctx;
  const items = await repos.transactions.findItems(current.id);
  const products = await repos.inventory.lockProducts(items.map((item) => item.productId));
  const lines = withProducts(items, products);
  if (lines.length < items.length) return err(AppErrors.notFound('Product'));
  const updated = await repos.transactions.update(current.id, sourcesFor('APPROVED'), patch, now);
  if (!updated) return ok(undefined);
  if (current.status === 'EXPIRED') {
    if (lines.some(({ item, product }) => product.stock < item.quantity)) return sendToReview(ctx);
    const reserved = await reserveAll(ctx, lines);
    if (!reserved.ok) return reserved;
  }
  return assignAll(ctx, lines);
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
