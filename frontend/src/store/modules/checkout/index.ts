import type { Module } from 'vuex';
import { quoteKey } from '@/domain/checkout/quote-key';
import { validateTerms } from '@/domain/checkout/terms';
import type { DeliveryField, DeliveryInput } from '@/domain/delivery/delivery.types';
import { validateDelivery } from '@/domain/delivery/delivery-validation';
import { FAILURE_COPY } from '@/domain/errors/failure-copy.map';
import type { FieldErrors } from '@/domain/field-errors.types';
import { ApiError } from '@/services/api/api.error';
import { describeFailure } from '@/services/errors/describe-failure';
import type { OrderItemInput } from '@/services/types/order-item';
import type { Quote } from '@/services/types/quote';
import { pickVisible } from '@/store/modules/visible';
import { purchaseBusy } from '@/store/resume/purchase-busy';
import type { CardMeta, CheckoutState } from '@/store/types/checkout-state';
import type { PayStep } from '@/store/types/pay-step';
import type { RootState } from '@/store/types/root-state';
import type { StoreDeps } from '@/store/types/store-deps';
import { createCardModule } from './card';
import type { CheckoutCtx } from './checkout.types';
import { EDIT_STEP } from './edit-step.map';
import { STEP_GATES } from './step-gates.map';

const QUOTE_RETRIES = 1;

function emptyDelivery(): DeliveryInput {
  return {
    fullName: '',
    email: '',
    phone: '',
    cityCode: '',
    addressLine: '',
    addressDetail: '',
  };
}

function initialCheckoutState(): CheckoutState {
  return {
    step: 'delivery',
    completed: { delivery: false, card: false },
    delivery: emptyDelivery(),
    deliveryTouched: {},
    deliverySubmitted: false,
    serverErrors: {},
    acceptedTerms: false,
    termsTouched: false,
    cardMeta: null,
    quote: null,
    quotedFor: null,
    quoteError: null,
    quoting: false,
    cartEmptied: false,
  };
}

function withoutKeys(
  errors: FieldErrors<DeliveryField>,
  keys: string[],
): FieldErrors<DeliveryField> {
  const rest = { ...errors };
  for (const key of keys) delete rest[key as DeliveryField];
  return rest;
}

function isOutOfStock(error: unknown): error is ApiError {
  return error instanceof ApiError && error.code === 'OUT_OF_STOCK';
}

function forgetCard(state: CheckoutState): void {
  state.cardMeta = null;
  state.quote = null;
  state.quotedFor = null;
  state.acceptedTerms = false;
  state.termsTouched = false;
  state.completed = { ...state.completed, card: false };
}

function furthestOpenStep(ctx: CheckoutCtx): PayStep {
  return ctx.getters.canOpen('card') ? 'card' : 'delivery';
}

export function createCheckoutModule(deps: StoreDeps): Module<CheckoutState, RootState> {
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
    namespaced: true,
    state: initialCheckoutState,
    modules: { card: createCardModule(deps) },
    getters: {
      deliveryErrors: (state, _getters, rootState) =>
        validateDelivery(
          state.delivery,
          (rootState.catalog.delivery?.cities ?? []).map((city) => city.code),
        ),
      deliveryValid: (_state, getters) => Object.keys(getters.deliveryErrors).length === 0,
      visibleDeliveryErrors: (state, getters) =>
        ({
          ...state.serverErrors,
          ...pickVisible<DeliveryField>(
            getters.deliveryErrors,
            state.deliveryTouched,
            state.deliverySubmitted,
          ),
        }) as FieldErrors<DeliveryField>,
      termsError: (state) => validateTerms(state.acceptedTerms),
      quoteFresh: (state, _getters, _rootState, rootGetters) =>
        state.quote !== null &&
        state.quotedFor === quoteKey(rootGetters['cart/orderItems'], state.delivery.cityCode),
      canOpen: (state, _getters, rootState) => (step: PayStep) =>
        STEP_GATES[step](state, rootState),
    },
    mutations: {
      SET_STEP(state, step: PayStep) {
        state.step = step;
      },
      SET_COMPLETED(state, patch: Partial<CheckoutState['completed']>) {
        state.completed = { ...state.completed, ...patch };
      },
      PATCH_DELIVERY(state, patch: Partial<DeliveryInput>) {
        Object.assign(state.delivery, patch);
        state.serverErrors = withoutKeys(state.serverErrors, Object.keys(patch));
      },
      SET_SERVER_ERRORS(state, errors: FieldErrors<DeliveryField>) {
        state.serverErrors = errors;
      },
      TOUCH_DELIVERY(state, field: DeliveryField) {
        state.deliveryTouched = { ...state.deliveryTouched, [field]: true };
      },
      SET_DELIVERY_SUBMITTED(state, value: boolean) {
        state.deliverySubmitted = value;
      },
      SET_TERMS(state, value: boolean) {
        state.acceptedTerms = value;
      },
      TOUCH_TERMS(state) {
        state.termsTouched = true;
      },
      SET_CARD_META(state, meta: CardMeta | null) {
        state.cardMeta = meta;
      },
      SET_QUOTE(state, payload: { quote: Quote; quotedFor: string }) {
        state.quote = payload.quote;
        state.quotedFor = payload.quotedFor;
      },
      CLEAR_QUOTE(state) {
        state.quote = null;
        state.quotedFor = null;
      },
      SET_QUOTE_ERROR(state, message: string | null) {
        state.quoteError = message;
      },
      SET_QUOTING(state, value: boolean) {
        state.quoting = value;
      },
      SET_CART_EMPTIED(state, value: boolean) {
        state.cartEmptied = value;
      },
      REOPEN_CARD(state) {
        forgetCard(state);
        state.step = 'card';
      },
      SETTLE(state) {
        forgetCard(state);
        state.step = state.completed.delivery ? 'card' : 'delivery';
      },
      RESET_PROGRESS(state) {
        const delivery = { ...state.delivery };
        Object.assign(state, initialCheckoutState(), { delivery });
      },
    },
    actions: {
      openStep(ctx, step: PayStep): boolean | Promise<boolean> {
        if (!ctx.getters.canOpen(step)) return false;
        if (step === 'review') return enterReview(ctx);
        ctx.commit('SET_STEP', step);
        return true;
      },
      async updateDelivery(ctx, patch: Partial<DeliveryInput>) {
        if (ctx.rootState.payment.payAttempted) return;
        const cityChanged =
          patch.cityCode !== undefined && patch.cityCode !== ctx.state.delivery.cityCode;
        ctx.commit('PATCH_DELIVERY', patch);
        if (cityChanged) await requestQuote(ctx);
      },
      touchDelivery({ commit }, field: DeliveryField) {
        commit('TOUCH_DELIVERY', field);
      },
      setTerms({ commit }, value: boolean) {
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
      editStep: (ctx, step: PayStep) => EDIT_STEP[step](ctx),
      resetFlow,
    },
  };
}
