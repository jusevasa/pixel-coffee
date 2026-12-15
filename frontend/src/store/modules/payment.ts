import type { Module } from 'vuex';
import { parseExpiry } from '@/domain/card/card-expiry';
import { detectBrand, normalizeCardNumber } from '@/domain/card/card-number';
import { FAILURE_COPY } from '@/domain/errors/failure-copy.map';
import { isFinalStatus } from '@/domain/order/order-status';
import { ApiError } from '@/services/api/api.error';
import { RequestAbortedError } from '@/services/api/request-aborted.error';
import type { RequestOptions } from '@/services/api/request-options.types';
import { describeFailure } from '@/services/errors/describe-failure';
import { errorCodeOf } from '@/services/errors/error-code-of';
import type { CreateTransactionInput } from '@/services/types/create-transaction-input';
import type { TransactionView } from '@/services/types/transaction-view';
import { ATTEMPT_RELEASING_CODES } from '@/store/modules/attempt-releasing-codes.constants';
import type { CardMeta } from '@/store/modules/checkout/state';
import { PAY_ERROR_REACTIONS } from '@/store/modules/pay-error-reactions.map';
import {
  MAX_POLLS,
  POLL_INTERVAL_MS,
  POLL_WINDOW_MS,
  REPLAY_ATTEMPTS,
  REPLAY_INTERVAL_MS,
} from '@/store/modules/payment.constants';
import type { PaymentCtx } from '@/store/modules/payment.types';
import { buildTransactionInput } from '@/store/modules/transaction-input';
import { purchaseBusy } from '@/store/resume/purchase-busy';
import type { PaymentState } from '@/store/types/payment-state';
import type { RootState } from '@/store/types/root-state';
import type { StoreDeps } from '@/store/types/store-deps';

interface ReplayOutcome {
  done: boolean;
  id: string | null;
}

function initialPaymentState(): PaymentState {
  return {
    acceptance: null,
    providerName: null,
    cardToken: null,
    idempotencyKey: null,
    transactionId: null,
    reference: null,
    status: null,
    transaction: null,
    polling: 'idle',
    busy: null,
    error: null,
    payAttempted: false,
    confirming: false,
  };
}

function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}

function markMissing({ state, commit }: PaymentCtx, id: string): void {
  commit('SET_POLLING', 'notFound');
  if (state.transactionId === id) commit('CLEAR_TRANSACTION');
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function trackCurrent({ state, commit, dispatch }: PaymentCtx, view: TransactionView) {
  const settles = !isFinalStatus(state.status) && isFinalStatus(view.status);
  commit('SET_REFERENCE', view.reference);
  commit('SET_STATUS', view.status);
  if (!settles) return;
  commit('SETTLE');
  commit('checkout/SETTLE', undefined, { root: true });
  if (view.status === 'APPROVED') await dispatch('cart/clear', undefined, { root: true });
}

async function applyView(ctx: PaymentCtx, view: TransactionView): Promise<void> {
  ctx.commit('SET_TRANSACTION', view);
  if (view.id === ctx.state.transactionId) await trackCurrent(ctx, view);
  await Promise.all(
    view.items.map(({ product }) =>
      ctx.dispatch(
        'catalog/applyStock',
        { productId: product.id, stock: product.stock },
        { root: true },
      ),
    ),
  );
}

async function adopt(ctx: PaymentCtx, view: TransactionView): Promise<string> {
  ctx.commit('ADOPT_TRANSACTION', view.id);
  await applyView(ctx, view);
  return view.id;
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

function pay(ctx: PaymentCtx, deps: StoreDeps): Promise<string | null> {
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

async function replayUntilSettled(ctx: PaymentCtx, deps: StoreDeps): Promise<string | null> {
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

function prepareCard(rootState: RootState) {
  const card = rootState.checkout.card;
  const digits = normalizeCardNumber(card.number);
  const expiry = parseExpiry(card.expiry);
  const brand = detectBrand(digits);
  if (!expiry || !brand) return null;
  return {
    brand,
    installments: card.installments,
    input: {
      number: digits,
      cvc: card.cvc,
      expMonth: expiry.month,
      expYear: expiry.year % 100,
      holder: card.holder.trim(),
    },
  };
}

async function storeToken(
  { commit, dispatch }: PaymentCtx,
  token: string,
  meta: CardMeta,
): Promise<void> {
  commit('SET_CARD_TOKEN', token);
  commit('checkout/SET_CARD_META', meta, { root: true });
  commit('SET_IDEMPOTENCY_KEY', null);
  await dispatch('checkout/card/clear', undefined, { root: true });
}

async function tokenizeCard(ctx: PaymentCtx, deps: StoreDeps): Promise<boolean> {
  const { state, commit, dispatch, rootGetters, rootState } = ctx;
  if (state.payAttempted) return false;
  if (!rootGetters['checkout/card/hasSecrets'] && state.cardToken) return true;
  const valid = await dispatch('checkout/card/submit', undefined, { root: true });
  const prepared = valid ? prepareCard(rootState) : null;
  if (!prepared) return false;
  commit('SET_BUSY', 'tokenizing');
  commit('SET_ERROR', null);
  try {
    const result = await deps.tokenizer.tokenize(prepared.input);
    const meta = {
      brand: prepared.brand,
      last4: result.lastFour,
      installments: prepared.installments,
    };
    await storeToken(ctx, result.token, meta);
    return true;
  } catch (error) {
    commit('SET_ERROR', describeFailure('tokenize', error));
    return false;
  } finally {
    commit('SET_BUSY', null);
  }
}

async function discardCard({ state, commit, dispatch }: PaymentCtx): Promise<boolean> {
  if (state.payAttempted) return false;
  commit('SET_CARD_TOKEN', null);
  commit('SET_IDEMPOTENCY_KEY', null);
  commit('checkout/SET_CARD_META', null, { root: true });
  await dispatch('checkout/card/clear', undefined, { root: true });
  return true;
}

async function retryWithNewCard({
  state,
  rootState,
  commit,
  dispatch,
}: PaymentCtx): Promise<boolean> {
  if (purchaseBusy(rootState)) return false;
  const { acceptance, providerName } = state;
  await dispatch('stopPolling');
  commit('RESET');
  commit('SET_ACCEPTANCE', acceptance);
  commit('SET_PROVIDER_NAME', providerName);
  commit('checkout/REOPEN_CARD', undefined, { root: true });
  commit('checkout/card/RESET', undefined, { root: true });
  return true;
}

export function createPaymentModule(deps: StoreDeps): Module<PaymentState, RootState> {
  let generation = 0;
  let pollController: AbortController | null = null;

  function sleep(signal: AbortSignal): Promise<void> {
    return new Promise((resolve) => {
      if (signal.aborted) {
        resolve();
        return;
      }
      const onAbort = () => {
        clearTimeout(timer);
        resolve();
      };
      const timer = setTimeout(() => {
        signal.removeEventListener('abort', onAbort);
        resolve();
      }, POLL_INTERVAL_MS);
      signal.addEventListener('abort', onAbort, { once: true });
    });
  }

  async function fetchOnce(
    ctx: PaymentCtx,
    id: string,
    mine: number,
    signal: AbortSignal,
  ): Promise<TransactionView | null> {
    try {
      const view = await deps.api.getTransaction(id, { signal });
      return mine === generation ? view : null;
    } catch (error) {
      if (error instanceof RequestAbortedError || mine !== generation) return null;
      if (isNotFound(error)) markMissing(ctx, id);
      else ctx.commit('SET_POLLING', 'error');
      return null;
    }
  }

  async function pollLoop(
    ctx: PaymentCtx,
    id: string,
    mine: number,
    signal: AbortSignal,
  ): Promise<void> {
    const deadline = deps.now().getTime() + POLL_WINDOW_MS;
    ctx.commit('SET_POLLING', 'polling');
    for (let attempt = 0; attempt < MAX_POLLS; attempt += 1) {
      if (attempt > 0) await sleep(signal);
      if (mine !== generation) return;
      if (deps.now().getTime() >= deadline) break;
      const view = await fetchOnce(ctx, id, mine, signal);
      if (!view) return;
      await applyView(ctx, view);
      if (isFinalStatus(view.status)) {
        ctx.commit('SET_POLLING', 'idle');
        return;
      }
    }
    ctx.commit('SET_POLLING', 'timeout');
  }

  async function runPoll(ctx: PaymentCtx, id: string): Promise<void> {
    generation += 1;
    const mine = generation;
    pollController?.abort();
    const controller = new AbortController();
    pollController = controller;
    try {
      await pollLoop(ctx, id, mine, controller.signal);
    } finally {
      if (pollController === controller) pollController = null;
    }
  }

  return {
    namespaced: true,
    state: initialPaymentState,
    getters: {
      isFinal: (state) => isFinalStatus(state.status),
      canPay: (state, _getters, rootState, rootGetters) =>
        Boolean(
          state.cardToken &&
            state.idempotencyKey &&
            rootGetters['checkout/quoteFresh'] &&
            rootState.checkout.cardMeta &&
            rootState.checkout.acceptedTerms &&
            !rootGetters['cart/isEmpty'],
        ),
      canReplay: (state, _getters, rootState, rootGetters) =>
        Boolean(
          state.payAttempted &&
            state.cardToken &&
            state.idempotencyKey &&
            rootState.checkout.cardMeta &&
            !rootGetters['cart/isEmpty'],
        ),
    },
    mutations: {
      SET_ACCEPTANCE(state, value: PaymentState['acceptance']) {
        state.acceptance = value;
      },
      SET_PROVIDER_NAME(state, value: string | null) {
        state.providerName = value;
      },
      SET_CARD_TOKEN(state, value: PaymentState['cardToken']) {
        state.cardToken = value;
      },
      SET_IDEMPOTENCY_KEY(state, value: string | null) {
        state.idempotencyKey = value;
      },
      ADOPT_TRANSACTION(state, id: string) {
        state.transactionId = id;
        state.reference = null;
        state.status = null;
      },
      SET_REFERENCE(state, value: string | null) {
        state.reference = value;
      },
      SET_STATUS(state, value: PaymentState['status']) {
        state.status = value;
      },
      SET_TRANSACTION(state, value: PaymentState['transaction']) {
        state.transaction = value;
      },
      SET_POLLING(state, value: PaymentState['polling']) {
        state.polling = value;
      },
      SET_BUSY(state, value: PaymentState['busy']) {
        state.busy = value;
      },
      SET_ERROR(state, value: string | null) {
        state.error = value;
      },
      SET_PAY_ATTEMPTED(state, value: boolean) {
        state.payAttempted = value;
      },
      SET_CONFIRMING(state, value: boolean) {
        state.confirming = value;
      },
      CLEAR_TRANSACTION(state) {
        state.transactionId = null;
        state.reference = null;
        state.status = null;
        state.transaction = null;
      },
      SETTLE(state) {
        state.cardToken = null;
        state.idempotencyKey = null;
        state.payAttempted = false;
      },
      RESET(state) {
        Object.assign(state, initialPaymentState());
      },
    },
    actions: {
      ensureIdempotencyKey({ state, commit }) {
        if (state.payAttempted || state.idempotencyKey) return;
        if (isFinalStatus(state.status)) commit('CLEAR_TRANSACTION');
        commit('SET_IDEMPOTENCY_KEY', deps.newId());
      },
      async loadAcceptanceLinks({ state, commit }) {
        if (state.error === FAILURE_COPY.loadTerms.fallback) commit('SET_ERROR', null);
        const [terms, config] = await Promise.allSettled([
          deps.api.getAcceptanceTokens(),
          deps.paymentConfig(),
        ]);
        commit(
          'SET_PROVIDER_NAME',
          config.status === 'fulfilled' ? config.value.displayName : null,
        );
        if (terms.status === 'fulfilled') commit('SET_ACCEPTANCE', terms.value);
        else commit('SET_ERROR', FAILURE_COPY.loadTerms.fallback);
      },
      tokenizeCard: (ctx) => tokenizeCard(ctx, deps),
      discardCard,
      pay: (ctx) => pay(ctx, deps),
      replayUntilSettled: (ctx) => replayUntilSettled(ctx, deps),
      async loadTransaction(ctx, payload: { id: string } & RequestOptions) {
        const { id, signal } = payload;
        const mine = generation;
        try {
          const view = await deps.api.getTransaction(id, { signal });
          if (mine !== generation) return null;
          if (ctx.state.polling === 'error' || ctx.state.polling === 'notFound') {
            ctx.commit('SET_POLLING', 'idle');
          }
          await applyView(ctx, view);
          return view;
        } catch (error) {
          if (error instanceof RequestAbortedError || mine !== generation) return null;
          if (isNotFound(error)) {
            markMissing(ctx, id);
            return null;
          }
          ctx.commit('SET_POLLING', 'error');
          ctx.commit('SET_ERROR', FAILURE_COPY.loadOrder.fallback);
          return null;
        }
      },
      pollTransaction: (ctx, id: string) => runPoll(ctx, id),
      stopPolling({ state, commit }) {
        generation += 1;
        pollController?.abort();
        pollController = null;
        if (state.polling === 'polling') commit('SET_POLLING', 'idle');
      },
      retryWithNewCard,
      async reset({ commit, dispatch }) {
        await dispatch('stopPolling');
        commit('RESET');
      },
    },
  };
}
