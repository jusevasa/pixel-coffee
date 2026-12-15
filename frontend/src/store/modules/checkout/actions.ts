import { quoteKey } from '@/domain/checkout/quote-key';
import type { DeliveryField, DeliveryInput } from '@/domain/delivery/delivery.types';
import { FAILURE_COPY } from '@/domain/errors/failure-copy.map';
import { ApiError } from '@/services/api/api.error';
import { describeFailure } from '@/services/errors/describe-failure';
import type { OrderItemInput } from '@/services/types/order-item';
import type { CheckoutCtx } from '@/store/modules/checkout/checkout.types';
import { EDIT_STEP } from '@/store/modules/checkout/edit-step.map';
import type { CheckoutGetters } from '@/store/modules/checkout/getters';
import type { CheckoutMutations } from '@/store/modules/checkout/mutations';
import type { CheckoutState } from '@/store/modules/checkout/state';
import { purchaseBusy } from '@/store/resume/purchase-busy';
import type { PayStep } from '@/store/types/pay-step';
import type { StoreDeps } from '@/store/types/store-deps';
import type { ActionHandlers, ModuleContext } from '@/store/types/store-helpers';

export interface CheckoutActions {
  openStep: (step: PayStep) => boolean | Promise<boolean>;
  updateDelivery: (patch: Partial<DeliveryInput>) => Promise<void>;
  touchDelivery: (field: DeliveryField) => void;
  setTerms: (value: boolean) => void;
  touchTerms: () => void;
  clearCartEmptied: () => void;
  completeDelivery: () => Promise<boolean>;
  requestQuote: () => Promise<void>;
  reviewOrder: () => Promise<boolean>;
  enterReview: () => Promise<boolean>;
  editStep: (payload: PayStep) => Promise<boolean>;
  resetFlow: () => Promise<boolean>;
}

export type CheckoutContext = ModuleContext<
  CheckoutState,
  CheckoutMutations,
  CheckoutActions,
  CheckoutGetters
>;

const QUOTE_RETRIES = 1;

function isOutOfStock(error: unknown): error is ApiError {
  return error instanceof ApiError && error.code === 'OUT_OF_STOCK';
}

function furthestOpenStep(ctx: CheckoutCtx): PayStep {
  return ctx.getters.canOpen('card') ? 'card' : 'delivery';
}

export function createCheckoutActions(
  deps: StoreDeps,
): ActionHandlers<CheckoutContext, CheckoutActions> {
  let quoteRun = 0;

  async function absorbShortages(ctx: CheckoutCtx, error: ApiError): Promise<void> {
    const notice: string | null = await ctx.dispatch('cart/applyShortages', error.shortages, {
      root: true,
    });
    await ctx.dispatch('ui/queueNotice', notice ?? FAILURE_COPY.quote.byCode.OUT_OF_STOCK, {
      root: true,
    });
  }

  async function quoteOnce(ctx: CheckoutCtx, mine: number, retries: number): Promise<void> {
    const items: OrderItemInput[] = ctx.rootGetters['cart/orderItems'];
    const { cityCode } = ctx.state.delivery;
    ctx.commit('SET_QUOTE_ERROR', null);
    if (items.length === 0) {
      ctx.commit('CLEAR_QUOTE');
      ctx.commit('SET_CART_EMPTIED', true);
      return;
    }
    if (!cityCode) {
      ctx.commit('CLEAR_QUOTE');
      return;
    }
    try {
      const quote = await deps.api.quote({ items, cityCode });
      if (mine === quoteRun) {
        ctx.commit('SET_QUOTE', { quote, quotedFor: quoteKey(items, cityCode) });
      }
    } catch (error) {
      if (mine !== quoteRun) return;
      ctx.commit('CLEAR_QUOTE');
      ctx.commit('SET_QUOTE_ERROR', describeFailure('quote', error));
      if (!isOutOfStock(error)) return;
      await absorbShortages(ctx, error);
      if (ctx.rootGetters['cart/isEmpty']) ctx.commit('SET_CART_EMPTIED', true);
      else if (retries > 0) await quoteOnce(ctx, mine, retries - 1);
    }
  }

  async function requestQuote(ctx: CheckoutCtx): Promise<void> {
    quoteRun += 1;
    const mine = quoteRun;
    ctx.commit('SET_QUOTING', true);
    try {
      await quoteOnce(ctx, mine, QUOTE_RETRIES);
    } finally {
      if (mine === quoteRun) ctx.commit('SET_QUOTING', false);
    }
  }

  async function enterReview(ctx: CheckoutCtx): Promise<boolean> {
    if (!ctx.getters.canOpen('review')) {
      ctx.commit('SET_STEP', furthestOpenStep(ctx));
      return false;
    }
    ctx.commit('SET_STEP', 'review');
    await requestQuote(ctx);
    await ctx.dispatch('payment/ensureIdempotencyKey', undefined, { root: true });
    return ctx.getters.quoteFresh;
  }

  async function completeDelivery(ctx: CheckoutCtx): Promise<boolean> {
    const { state, getters, commit, rootState } = ctx;
    if (!getters.deliveryValid) {
      commit('SET_DELIVERY_SUBMITTED', true);
      return false;
    }
    commit('SET_COMPLETED', { delivery: true });
    if (state.completed.card && rootState.payment.cardToken) {
      await enterReview(ctx);
      return true;
    }
    commit('SET_STEP', 'card');
    return true;
  }

  async function reviewOrder(ctx: CheckoutCtx): Promise<boolean> {
    const { getters, commit, dispatch } = ctx;
    if (!getters.canOpen('card')) return false;
    if (getters.termsError) {
      commit('TOUCH_TERMS');
      return false;
    }
    const tokenized: boolean = await dispatch('payment/tokenizeCard', undefined, { root: true });
    if (!tokenized) return false;
    await requestQuote(ctx);
    if (!getters.quoteFresh) return false;
    commit('SET_COMPLETED', { card: true });
    await dispatch('payment/ensureIdempotencyKey', undefined, { root: true });
    commit('SET_STEP', 'review');
    return true;
  }

  async function resetFlow({ commit, dispatch, rootState }: CheckoutCtx): Promise<boolean> {
    if (purchaseBusy(rootState)) return false;
    await dispatch('payment/stopPolling', undefined, { root: true });
    commit('RESET_PROGRESS');
    commit('checkout/card/RESET', undefined, { root: true });
    commit('payment/RESET', undefined, { root: true });
    return true;
  }

  return {
    openStep(ctx, step) {
      if (!ctx.getters.canOpen(step)) return false;
      if (step === 'review') return enterReview(ctx);
      ctx.commit('SET_STEP', step);
      return true;
    },
    async updateDelivery(ctx, patch) {
      if (ctx.rootState.payment.payAttempted) return;
      const cityChanged =
        patch.cityCode !== undefined && patch.cityCode !== ctx.state.delivery.cityCode;
      ctx.commit('PATCH_DELIVERY', patch);
      if (cityChanged) await requestQuote(ctx);
    },
    touchDelivery({ commit }, field) {
      commit('TOUCH_DELIVERY', field);
    },
    setTerms({ commit }, value) {
      commit('SET_TERMS', value);
    },
    touchTerms({ commit }) {
      commit('TOUCH_TERMS');
    },
    clearCartEmptied({ commit }) {
      commit('SET_CART_EMPTIED', false);
    },
    completeDelivery,
    requestQuote,
    reviewOrder,
    enterReview,
    editStep: (ctx, step) => EDIT_STEP[step](ctx),
    resetFlow,
  };
}
