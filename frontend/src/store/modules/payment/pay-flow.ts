import { ApiError } from '@/services/api/api.error';
import { describeFailure } from '@/services/errors/describe-failure';
import { errorCodeOf } from '@/services/errors/error-code-of';
import type { CreateTransactionInput } from '@/services/types/create-transaction-input';
import type { TransactionView } from '@/services/types/transaction-view';
import { ATTEMPT_RELEASING_CODES } from '@/store/modules/payment/attempt-releasing-codes.constants';
import { PAY_ERROR_REACTIONS } from '@/store/modules/payment/pay-error-reactions.map';
import { REPLAY_ATTEMPTS, REPLAY_INTERVAL_MS } from '@/store/modules/payment/payment.constants';
import type { PaymentCtx } from '@/store/modules/payment/payment.types';
import { buildTransactionInput } from '@/store/modules/payment/transaction-input';
import { adopt } from '@/store/modules/payment/transaction-view';
import type { StoreDeps } from '@/store/types/store-deps';

interface ReplayOutcome {
  done: boolean;
  id: string | null;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function handlePayError(ctx: PaymentCtx, error: unknown): Promise<void> {
  if (error instanceof ApiError) {
    const reaction = PAY_ERROR_REACTIONS[errorCodeOf(error)];
    if (reaction) {
      await reaction(ctx, error);
      return;
    }
  }
  ctx.commit('SET_ERROR', describeFailure('pay', error));
}

function keepsAttempt(error: unknown): boolean {
  return errorCodeOf(error) === 'IDEMPOTENCY_CONFLICT';
}

function releasesAttempt(error: unknown): boolean {
  return error instanceof ApiError && ATTEMPT_RELEASING_CODES.includes(errorCodeOf(error));
}

async function postTransaction(
  { state, commit }: PaymentCtx,
  deps: StoreDeps,
  input: CreateTransactionInput,
): Promise<TransactionView> {
  commit('SET_PAY_ATTEMPTED', true);
  try {
    const view = await deps.api.createTransaction(input, state.idempotencyKey ?? '');
    commit('SET_PAY_ATTEMPTED', false);
    return view;
  } catch (error) {
    if (releasesAttempt(error)) commit('SET_PAY_ATTEMPTED', false);
    throw error;
  }
}

async function sendTransaction(ctx: PaymentCtx, deps: StoreDeps): Promise<string> {
  const tokens = await deps.api.getAcceptanceTokens();
  const input = buildTransactionInput(ctx.rootState, ctx.rootGetters['cart/orderItems'], tokens);
  return adopt(ctx, await postTransaction(ctx, deps, input));
}

async function submitTransaction(ctx: PaymentCtx, deps: StoreDeps): Promise<string | null> {
  const { commit } = ctx;
  commit('SET_BUSY', 'paying');
  commit('SET_ERROR', null);
  try {
    return await sendTransaction(ctx, deps);
  } catch (error) {
    await handlePayError(ctx, error);
    return null;
  } finally {
    commit('SET_BUSY', null);
  }
}

export function pay(ctx: PaymentCtx, deps: StoreDeps): Promise<string | null> {
  const { getters, state } = ctx;
  if (!getters.canPay || state.busy || state.confirming) return Promise.resolve(null);
  return submitTransaction(ctx, deps);
}

async function replayOnce(ctx: PaymentCtx, deps: StoreDeps): Promise<ReplayOutcome> {
  try {
    return { done: true, id: await sendTransaction(ctx, deps) };
  } catch (error) {
    await handlePayError(ctx, error);
    return { done: !ctx.state.payAttempted || keepsAttempt(error), id: null };
  }
}

export async function replayUntilSettled(ctx: PaymentCtx, deps: StoreDeps): Promise<string | null> {
  const { getters, state, commit } = ctx;
  if (!getters.canReplay || state.busy || state.confirming) return null;
  commit('SET_CONFIRMING', true);
  commit('SET_ERROR', null);
  try {
    for (let attempt = 0; attempt < REPLAY_ATTEMPTS; attempt += 1) {
      if (attempt > 0) await wait(REPLAY_INTERVAL_MS);
      const outcome = await replayOnce(ctx, deps);
      if (outcome.done) return outcome.id;
    }
    return null;
  } finally {
    commit('SET_CONFIRMING', false);
  }
}
