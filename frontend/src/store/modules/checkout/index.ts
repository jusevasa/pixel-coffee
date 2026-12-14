import type { ActionContext, Module } from 'vuex';
import type { DeliveryField, DeliveryInput } from '@/domain/delivery/delivery.types';
import { validateDelivery } from '@/domain/delivery/delivery-validation';
import type { FieldErrors } from '@/domain/field-errors.types';
import { ApiError } from '@/services/api/api.error';
import type { Product } from '@/services/types/product';
import { pickVisible } from '@/store/modules/visible';
import type { CardMeta, CheckoutState, CheckoutStep } from '@/store/types/checkout-state';
import type { RootState } from '@/store/types/root-state';
import type { StoreDeps } from '@/store/types/store-deps';
import { createCardModule } from './card';

const MAX_PER_ORDER = 5;
const QUOTE_ERROR = 'No pudimos calcular el total. Intenta de nuevo.';

type Ctx = ActionContext<CheckoutState, RootState>;

function emptyDelivery(): DeliveryInput {
  return {
    fullName: '',
    email: '',
    phone: '',
    cityCode: '',
    addressLine: '',
    addressDetail: '',
    acceptedTerms: false,
  };
}

function initialCheckoutState(): CheckoutState {
  return {
    productId: null,
    slug: null,
    quantity: 1,
    step: 'product',
    delivery: emptyDelivery(),
    deliveryTouched: {},
    deliverySubmitted: false,
    serverErrors: {},
    cardMeta: null,
    quote: null,
    quoteError: null,
  };
}

function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : QUOTE_ERROR;
}

async function ensureCities(ctx: Ctx): Promise<void> {
  if (!ctx.rootState.catalog.delivery) {
    await ctx.dispatch('catalog/fetchDeliveryOptions', undefined, { root: true });
  }
}

async function requestQuote(ctx: Ctx, deps: StoreDeps): Promise<void> {
  const { state, commit, dispatch } = ctx;
  try {
    const quote = await deps.api.quote({
      productId: state.productId ?? '',
      quantity: state.quantity,
      cityCode: state.delivery.cityCode,
    });
    commit('SET_QUOTE', quote);
    commit('SET_STEP', 'summary');
    await dispatch('payment/ensureIdempotencyKey', undefined, { root: true });
  } catch (error) {
    commit('SET_STEP', 'details');
    commit('SET_QUOTE_ERROR', errorMessage(error));
  }
}

async function goToSummary(ctx: Ctx, deps: StoreDeps): Promise<void> {
  const { getters, commit, dispatch, rootState } = ctx;
  commit('SET_QUOTE_ERROR', null);
  try {
    await ensureCities(ctx);
  } catch (error) {
    commit('SET_QUOTE_ERROR', errorMessage(error));
    return;
  }
  if (!getters.deliveryValid) {
    commit('SET_DELIVERY_SUBMITTED', true);
    await dispatch('ui/setDetailsTab', 'delivery', { root: true });
    return;
  }
  if (!rootState.payment.cardToken) {
    await dispatch('ui/setDetailsTab', 'card', { root: true });
    return;
  }
  await requestQuote(ctx, deps);
}

async function endFlow({ commit, dispatch }: Ctx): Promise<void> {
  await dispatch('payment/stopPolling', undefined, { root: true });
  commit('RESET_PROGRESS');
  commit('checkout/card/RESET', undefined, { root: true });
  commit('payment/RESET', undefined, { root: true });
  await dispatch('ui/closeDetails', undefined, { root: true });
}

function currentStep(ctx: Ctx): CheckoutStep {
  return ctx.state.step;
}

async function restoreFlow(ctx: Ctx, deps: StoreDeps, slug: string): Promise<string | null> {
  const { state, commit, dispatch, rootState, rootGetters } = ctx;
  if (state.slug !== slug) return null;
  if (state.step === 'summary' && rootGetters['payment/canReplay']) {
    const orderId: string | null = await dispatch('payment/replayPayment', undefined, {
      root: true,
    });
    if (orderId || currentStep(ctx) !== 'summary') return orderId;
  }
  if (currentStep(ctx) === 'summary' && rootState.payment.cardToken) {
    await requestQuote(ctx, deps);
    if (currentStep(ctx) === 'details') {
      await dispatch('ui/openDetails', 'delivery', { root: true });
    }
    return null;
  }
  if (currentStep(ctx) === 'summary') {
    commit('SET_STEP', 'details');
    await dispatch('ui/openDetails', 'card', { root: true });
    return null;
  }
  if (currentStep(ctx) === 'details') await dispatch('ui/openDetails', undefined, { root: true });
  return null;
}

function withoutKeys(
  errors: FieldErrors<DeliveryField>,
  keys: string[],
): FieldErrors<DeliveryField> {
  const rest = { ...errors };
  for (const key of keys) delete rest[key as DeliveryField];
  return rest;
}

export function createCheckoutModule(deps: StoreDeps): Module<CheckoutState, RootState> {
  return {
    namespaced: true,
    state: initialCheckoutState,
    modules: { card: createCardModule(deps) },
    getters: {
      product: (state, _getters, rootState): Product | null => {
        const { products, current } = rootState.catalog;
        const found = products.find((item) => item.id === state.productId);
        if (found) return found;
        return current?.id === state.productId ? current : null;
      },
      maxQuantity: (_state, getters) => Math.min(MAX_PER_ORDER, getters.product?.stock ?? 0),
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
    },
    mutations: {
      SET_PRODUCT(state, payload: { id: string; slug: string }) {
        if (state.productId !== payload.id) {
          state.quantity = 1;
          state.step = 'product';
          state.quote = null;
          state.quoteError = null;
          state.serverErrors = {};
        }
        state.productId = payload.id;
        state.slug = payload.slug;
      },
      SET_QUANTITY(state, quantity: number) {
        state.quantity = quantity;
      },
      SET_STEP(state, step: CheckoutState['step']) {
        state.step = step;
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
      SET_CARD_META(state, meta: CardMeta | null) {
        state.cardMeta = meta;
      },
      SET_QUOTE(state, quote: CheckoutState['quote']) {
        state.quote = quote;
      },
      SET_QUOTE_ERROR(state, message: string | null) {
        state.quoteError = message;
      },
      SETTLE(state) {
        state.cardMeta = null;
        state.quote = null;
        state.delivery.acceptedTerms = false;
      },
      RESET_PROGRESS(state) {
        const delivery = { ...state.delivery, acceptedTerms: false };
        Object.assign(state, initialCheckoutState(), { delivery });
      },
    },
    actions: {
      async selectProduct({ state, commit, dispatch }, product: Product) {
        const changed = state.productId !== product.id;
        commit('SET_PRODUCT', { id: product.id, slug: product.slug });
        if (changed) await dispatch('ui/closeDetails', undefined, { root: true });
      },
      setQuantity({ commit, getters }, quantity: number) {
        commit('SET_QUANTITY', Math.max(1, Math.min(quantity, getters.maxQuantity)));
      },
      async startDetails({ commit, dispatch }) {
        commit('SET_STEP', 'details');
        await dispatch('ui/openDetails', undefined, { root: true });
      },
      updateDelivery({ commit }, patch: Partial<DeliveryInput>) {
        commit('PATCH_DELIVERY', patch);
      },
      touchDelivery({ commit }, field: DeliveryField) {
        commit('TOUCH_DELIVERY', field);
      },
      goToSummary: (ctx) => goToSummary(ctx, deps),
      async editDetails({ commit, dispatch }) {
        commit('SET_STEP', 'details');
        await dispatch('ui/openDetails', undefined, { root: true });
      },
      async backToProduct({ commit, dispatch }) {
        commit('SET_STEP', 'product');
        await dispatch('ui/closeDetails', undefined, { root: true });
      },
      setCardMeta({ commit }, meta: CardMeta | null) {
        commit('SET_CARD_META', meta);
      },
      restoreFlow: (ctx, slug: string) => restoreFlow(ctx, deps, slug),
      endFlow,
    },
  };
}
