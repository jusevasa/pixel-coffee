import { FAILURE_COPY } from '@/domain/errors/failure-copy.map';
import { isFinalStatus } from '@/domain/order/order-status';
import { RequestAbortedError } from '@/services/api/request-aborted.error';
import type { RequestOptions } from '@/services/api/request-options.types';
import type { TransactionView } from '@/services/types/transaction-view';
import { discardCard, retryWithNewCard, tokenizeCard } from '@/store/modules/payment/card-flow';
import type { PaymentGetters } from '@/store/modules/payment/getters';
import { isNotFound } from '@/store/modules/payment/is-not-found';
import type { PaymentMutations } from '@/store/modules/payment/mutations';
import { pay, replayUntilSettled } from '@/store/modules/payment/pay-flow';
import { createPoller } from '@/store/modules/payment/polling';
import type { PaymentState } from '@/store/modules/payment/state';
import { applyView, markMissing } from '@/store/modules/payment/transaction-view';
import type { StoreDeps } from '@/store/types/store-deps';
import type { ActionHandlers, ModuleContext } from '@/store/types/store-helpers';

export type LoadTransactionPayload = { id: string } & RequestOptions;

export interface PaymentActions {
  ensureIdempotencyKey: () => void;
  loadAcceptanceLinks: () => Promise<void>;
  tokenizeCard: () => Promise<boolean>;
  discardCard: () => Promise<boolean>;
  pay: () => Promise<string | null>;
  replayUntilSettled: () => Promise<string | null>;
  loadTransaction: (payload: LoadTransactionPayload) => Promise<TransactionView | null>;
  pollTransaction: (id: string) => Promise<void>;
  stopPolling: () => void;
  retryWithNewCard: () => Promise<boolean>;
  reset: () => Promise<void>;
}

export type PaymentContext = ModuleContext<
  PaymentState,
  PaymentMutations,
  PaymentActions,
  PaymentGetters
>;

export function createPaymentActions(
  deps: StoreDeps,
): ActionHandlers<PaymentContext, PaymentActions> {
  const poller = createPoller(deps);

  return {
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
      commit('SET_PROVIDER_NAME', config.status === 'fulfilled' ? config.value.displayName : null);
      if (terms.status === 'fulfilled') commit('SET_ACCEPTANCE', terms.value);
      else commit('SET_ERROR', FAILURE_COPY.loadTerms.fallback);
    },
    tokenizeCard: (ctx) => tokenizeCard(ctx, deps),
    discardCard,
    pay: (ctx) => pay(ctx, deps),
    replayUntilSettled: (ctx) => replayUntilSettled(ctx, deps),
    async loadTransaction(ctx, payload) {
      const { id, signal } = payload;
      const mine = poller.current();
      try {
        const view = await deps.api.getTransaction(id, { signal });
        if (mine !== poller.current()) return null;
        if (ctx.state.polling === 'error' || ctx.state.polling === 'notFound') {
          ctx.commit('SET_POLLING', 'idle');
        }
        await applyView(ctx, view);
        return view;
      } catch (error) {
        if (error instanceof RequestAbortedError || mine !== poller.current()) return null;
        if (isNotFound(error)) {
          markMissing(ctx, id);
          return null;
        }
        ctx.commit('SET_POLLING', 'error');
        ctx.commit('SET_ERROR', FAILURE_COPY.loadOrder.fallback);
        return null;
      }
    },
    pollTransaction: (ctx, id) => poller.run(ctx, id),
    stopPolling({ state, commit }) {
      poller.stop();
      if (state.polling === 'polling') commit('SET_POLLING', 'idle');
    },
    retryWithNewCard,
    async reset({ commit, dispatch }) {
      await dispatch('stopPolling');
      commit('RESET');
    },
  };
}
