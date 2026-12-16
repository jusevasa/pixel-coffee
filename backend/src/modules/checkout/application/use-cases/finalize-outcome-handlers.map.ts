import { ProductRecord } from '@/modules/catalog/domain/interfaces/product.interface';
import { GATEWAY_TO_TRANSACTION_STATUS } from '@/modules/checkout/application/maps/gateway-status-to-transaction-status.map';
import { Outcome } from '@/modules/checkout/application/ports/in/finalize-outcome.types';
import { FinalizeContext } from '@/modules/checkout/application/use-cases/finalize-context.types';
import { assignCopies } from '@/modules/checkout/domain/copies';
import { TransactionItemRecord } from '@/modules/checkout/domain/records/transaction-item.record';
import { TransactionPatch } from '@/modules/checkout/domain/records/transaction-patch';
import { sourcesFor } from '@/modules/checkout/domain/transaction-transitions.map';
import { GatewayStatus } from '@/modules/payments/domain/enums/gateway-status.enum';
import { GatewayTransaction } from '@/modules/payments/domain/interfaces/gateway-transaction.interface';
import { AppErrors } from '@/shared/errors/app-errors';
import { AppError } from '@/shared/types/app-error.types';
import { Result } from '@/shared/types/result.types';
import { TransactionStatus } from '@/shared/types/transaction-status.types';
import { err, ok } from '@/shared/utils/result';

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

async function reserveAll({ repos }: FinalizeContext, lines: readonly ItemLine[]): Promise<void> {
  for (const { item } of lines) {
    const reserved = await repos.inventory.reserveStock(item.productId, item.quantity);
    if (!reserved) {
      throw new Error(`Stock reservation failed under lock for product ${item.productId}`);
    }
  }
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
    await reserveAll(ctx, lines);
  }
  return assignAll(ctx, lines);
}

async function applyGateway(
  ctx: FinalizeContext,
  result: GatewayTransaction,
): Promise<Result<void, AppError>> {
  const { repos, current, now } = ctx;
  if (result.status === GatewayStatus.Pending) {
    await repos.transactions.update(
      current.id,
      ['PENDING'],
      { gatewayTransactionId: result.id },
      now,
    );
    return ok(undefined);
  }
  const status = GATEWAY_TO_TRANSACTION_STATUS[result.status];
  const patch: TransactionPatch = {
    status,
    statusMessage: result.statusMessage,
    gatewayTransactionId: result.id,
    finalizedAt: now,
  };
  if (result.status === GatewayStatus.Approved) return approve(ctx, patch);
  return cancel(ctx, status, patch);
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
