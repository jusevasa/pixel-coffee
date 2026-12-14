import type { ActionContext, Module } from 'vuex';
import { parseExpiry } from '@/domain/card/card-expiry';
import { detectBrand, normalizeCardNumber } from '@/domain/card/card-number';
import type { DeliveryField } from '@/domain/delivery/delivery.types';
import { normalizePhone } from '@/domain/delivery/phone';
import type { FieldErrors } from '@/domain/field-errors.types';
import { isFinalStatus } from '@/domain/order/order-status';
import { ApiError } from '@/services/api/api.error';
import { TokenizationRejectedError } from '@/services/payments/tokenization-rejected.error';
import type { AcceptanceTokens } from '@/services/types/acceptance-tokens';
import type { CreateTransactionInput } from '@/services/types/create-transaction-input';
import type { TransactionView } from '@/services/types/transaction-view';
import type { CardMeta } from '@/store/types/checkout-state';
import type { PaymentState } from '@/store/types/payment-state';
import type { RootState } from '@/store/types/root-state';
import type { StoreDeps } from '@/store/types/store-deps';

const POLL_INTERVAL_MS = 2000;
const POLL_WINDOW_MS = 60_000;
const MAX_POLLS = 30;

const TOKENIZATION_REJECTED = 'La pasarela de pago no aceptó la tarjeta. Revisa los datos.';
const TOKENIZATION_UNAVAILABLE = 'No pudimos conectar con la pasarela de pago. Intenta de nuevo.';
const PAY_FAILED =
  'No pudimos completar el pago. Puedes intentarlo de nuevo sin riesgo de un doble cobro.';
const KEY_CONFLICT =
  'Ya enviamos un pago con estos datos. Deja los datos como estaban para continuar.';
const OUT_OF_STOCK = 'Se agotaron las copias mientras pagabas. Revisa el stock.';
const LOAD_ORDER_ERROR = 'No pudimos consultar tu pedido';
export const LOAD_TERMS_ERROR = 'No pudimos cargar los términos';

const SERVER_FIELDS: Record<string, DeliveryField> = {
  'customer.email': 'email',
  'customer.fullName': 'fullName',
  'customer.phone': 'phone',
  'delivery.cityCode': 'cityCode',
  'delivery.addressLine': 'addressLine',
  'delivery.addressDetail': 'addressDetail',
};

type Ctx = ActionContext<PaymentState, RootState>;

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
  };
}

function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}

function markMissing({ state, commit }: Ctx, id: string): void {
  commit('SET_POLLING', 'notFound');
  if (state.transactionId === id) commit('CLEAR_TRANSACTION');
}

function mapServerFields(fields: Record<string, string>): FieldErrors<DeliveryField> {
  const mapped: FieldErrors<DeliveryField> = {};
  for (const [key, message] of Object.entries(fields)) {
    const target = SERVER_FIELDS[key];
    if (target) mapped[target] = message;
  }
  return mapped;
}

function buildInput(root: RootState, tokens: AcceptanceTokens): CreateTransactionInput {
  const { checkout, payment } = root;
  const { delivery, cardMeta } = checkout;
  const detail = delivery.addressDetail.trim();
  return {
    productId: checkout.productId ?? '',
    quantity: checkout.quantity,
    customer: {
      email: delivery.email.trim().toLowerCase(),
      fullName: delivery.fullName.trim(),
      phone: normalizePhone(delivery.phone),
    },
    delivery: {
      cityCode: delivery.cityCode,
      addressLine: delivery.addressLine.trim(),
      ...(detail ? { addressDetail: detail } : {}),
    },
    payment: {
      cardToken: payment.cardToken ?? '',
      installments: cardMeta?.installments ?? 1,
      brand: cardMeta?.brand ?? 'VISA',
      last4: cardMeta?.last4 ?? '',
      acceptanceToken: tokens.acceptanceToken,
      personalAuthToken: tokens.personalAuthToken,
    },
  };
}

function applyView({ commit, dispatch }: Ctx, view: TransactionView): Promise<void> {
  commit('SET_TRANSACTION_ID', view.id);
  commit('SET_REFERENCE', view.reference);
  commit('SET_STATUS', view.status);
  commit('SET_TRANSACTION', view);
  if (isFinalStatus(view.status)) {
    commit('SETTLE');
    commit('checkout/SETTLE', undefined, { root: true });
  }
  return dispatch(
    'catalog/applyStock',
    { productId: view.product.id, stock: view.product.stock },
    { root: true },
  );
}

async function handleOutOfStock({ commit, dispatch, rootState }: Ctx): Promise<void> {
  commit('checkout/SET_STEP', 'product', { root: true });
  commit('checkout/SET_QUOTE', null, { root: true });
  await dispatch('ui/closeDetails', undefined, { root: true });
  await dispatch('ui/queueNotice', OUT_OF_STOCK, { root: true });
  const slug = rootState.checkout.slug;
  if (slug) await dispatch('catalog/fetchProduct', slug, { root: true });
  await dispatch('checkout/setQuantity', rootState.checkout.quantity, { root: true });
}

async function handleValidation({ commit, dispatch }: Ctx, error: ApiError): Promise<void> {
  const mapped = mapServerFields(error.fields);
  if (Object.keys(mapped).length === 0) {
    commit('SET_ERROR', error.message);
    return;
  }
  commit('checkout/SET_SERVER_ERRORS', mapped, { root: true });
  commit('checkout/SET_STEP', 'details', { root: true });
  await dispatch('ui/openDetails', 'delivery', { root: true });
}

async function handlePayError(ctx: Ctx, error: unknown): Promise<null> {
  const { commit } = ctx;
  if (error instanceof ApiError && error.code === 'OUT_OF_STOCK') {
    await handleOutOfStock(ctx);
  } else if (error instanceof ApiError && error.code === 'VALIDATION_ERROR') {
    await handleValidation(ctx, error);
  } else if (error instanceof ApiError && error.code === 'IDEMPOTENCY_CONFLICT') {
    commit('SET_ERROR', KEY_CONFLICT);
  } else {
    commit('SET_ERROR', PAY_FAILED);
  }
  return null;
}

function isKnownRejection(error: unknown): boolean {
  return error instanceof ApiError && error.status >= 400 && error.status < 500;
}

async function postTransaction(
  { state, commit }: Ctx,
  deps: StoreDeps,
  input: CreateTransactionInput,
): Promise<TransactionView> {
  commit('SET_PAY_ATTEMPTED', true);
  try {
    const view = await deps.api.createTransaction(input, state.idempotencyKey ?? '');
    commit('SET_PAY_ATTEMPTED', false);
    return view;
  } catch (error) {
    if (isKnownRejection(error)) commit('SET_PAY_ATTEMPTED', false);
    throw error;
  }
}

async function submitTransaction(ctx: Ctx, deps: StoreDeps): Promise<string | null> {
  const { commit, rootState } = ctx;
  commit('SET_BUSY', 'paying');
  commit('SET_ERROR', null);
  try {
    const tokens = await deps.api.getAcceptanceTokens();
    const view = await postTransaction(ctx, deps, buildInput(rootState, tokens));
    await applyView(ctx, view);
    commit('checkout/SET_STEP', 'result', { root: true });
    return view.id;
  } catch (error) {
    return await handlePayError(ctx, error);
  } finally {
    commit('SET_BUSY', null);
  }
}

function pay(ctx: Ctx, deps: StoreDeps): Promise<string | null> {
  if (!ctx.getters.canPay || ctx.state.busy) return Promise.resolve(null);
  return submitTransaction(ctx, deps);
}

function replayPayment(ctx: Ctx, deps: StoreDeps): Promise<string | null> {
  if (!ctx.getters.canReplay || ctx.state.busy) return Promise.resolve(null);
  return submitTransaction(ctx, deps);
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

async function storeToken({ commit, dispatch }: Ctx, token: string, meta: CardMeta): Promise<void> {
  commit('SET_CARD_TOKEN', token);
  commit('checkout/SET_CARD_META', meta, { root: true });
  commit('SET_IDEMPOTENCY_KEY', null);
  await dispatch('checkout/card/clear', undefined, { root: true });
}

async function tokenizeCard(ctx: Ctx, deps: StoreDeps): Promise<boolean> {
  const { state, commit, dispatch, rootGetters, rootState } = ctx;
  if (!rootGetters['checkout/card/hasSecrets'] && state.cardToken) return true;
  const valid = await dispatch('checkout/card/submit', undefined, { root: true });
  const prepared = valid ? prepareCard(rootState) : null;
  if (!prepared) {
    await dispatch('ui/setDetailsTab', 'card', { root: true });
    return false;
  }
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
    commit(
      'SET_ERROR',
      error instanceof TokenizationRejectedError ? TOKENIZATION_REJECTED : TOKENIZATION_UNAVAILABLE,
    );
    return false;
  } finally {
    commit('SET_BUSY', null);
  }
}

export function createPaymentModule(deps: StoreDeps): Module<PaymentState, RootState> {
  let generation = 0;

  function sleep(): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
  }

  async function fetchOnce(ctx: Ctx, id: string, mine: number): Promise<TransactionView | null> {
    try {
      const view = await deps.api.getTransaction(id);
      return mine === generation ? view : null;
    } catch (error) {
      if (mine !== generation) return null;
      if (isNotFound(error)) markMissing(ctx, id);
      else ctx.commit('SET_POLLING', 'error');
      return null;
    }
  }

  async function runPoll(ctx: Ctx, id: string): Promise<void> {
    generation += 1;
    const mine = generation;
    const deadline = deps.now().getTime() + POLL_WINDOW_MS;
    ctx.commit('SET_POLLING', 'polling');
    for (let attempt = 0; attempt < MAX_POLLS; attempt += 1) {
      if (attempt > 0) await sleep();
      if (mine !== generation) return;
      if (deps.now().getTime() >= deadline) break;
      const view = await fetchOnce(ctx, id, mine);
      if (!view) return;
      await applyView(ctx, view);
      if (isFinalStatus(view.status)) {
        ctx.commit('SET_POLLING', 'idle');
        return;
      }
    }
    ctx.commit('SET_POLLING', 'timeout');
  }

  return {
    namespaced: true,
    state: initialPaymentState,
    getters: {
      isFinal: (state) => isFinalStatus(state.status),
      canPay: (state, _getters, rootState) =>
        Boolean(
          state.cardToken &&
            state.idempotencyKey &&
            rootState.checkout.quote &&
            rootState.checkout.cardMeta &&
            rootState.checkout.productId,
        ),
      canReplay: (state, _getters, rootState) =>
        Boolean(
          state.payAttempted &&
            state.cardToken &&
            state.idempotencyKey &&
            rootState.checkout.cardMeta &&
            rootState.checkout.productId,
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
      SET_TRANSACTION_ID(state, value: string | null) {
        state.transactionId = value;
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
        if (!state.idempotencyKey) commit('SET_IDEMPOTENCY_KEY', deps.newId());
      },
      async loadAcceptanceLinks({ state, commit }) {
        if (state.error === LOAD_TERMS_ERROR) commit('SET_ERROR', null);
        const [terms, config] = await Promise.allSettled([
          deps.api.getAcceptanceTokens(),
          deps.paymentConfig(),
        ]);
        commit(
          'SET_PROVIDER_NAME',
          config.status === 'fulfilled' ? config.value.displayName : null,
        );
        if (terms.status === 'fulfilled') commit('SET_ACCEPTANCE', terms.value);
        else commit('SET_ERROR', LOAD_TERMS_ERROR);
      },
      tokenizeCard: (ctx) => tokenizeCard(ctx, deps),
      pay: (ctx) => pay(ctx, deps),
      replayPayment: (ctx) => replayPayment(ctx, deps),
      async loadTransaction(ctx, id: string) {
        const mine = generation;
        try {
          const view = await deps.api.getTransaction(id);
          if (mine !== generation) return null;
          if (ctx.state.polling === 'error' || ctx.state.polling === 'notFound') {
            ctx.commit('SET_POLLING', 'idle');
          }
          await applyView(ctx, view);
          return view;
        } catch (error) {
          if (mine !== generation) return null;
          if (isNotFound(error)) {
            markMissing(ctx, id);
            return null;
          }
          ctx.commit('SET_POLLING', 'error');
          ctx.commit('SET_ERROR', LOAD_ORDER_ERROR);
          return null;
        }
      },
      pollTransaction: (ctx, id: string) => runPoll(ctx, id),
      stopPolling({ state, commit }) {
        generation += 1;
        if (state.polling === 'polling') commit('SET_POLLING', 'idle');
      },
      async retryWithNewCard({ state, commit, dispatch }) {
        const { acceptance, providerName } = state;
        await dispatch('stopPolling');
        commit('RESET');
        commit('SET_ACCEPTANCE', acceptance);
        commit('SET_PROVIDER_NAME', providerName);
        commit('checkout/SET_CARD_META', null, { root: true });
        commit('checkout/SET_QUOTE', null, { root: true });
        commit('checkout/SET_STEP', 'details', { root: true });
        commit('checkout/card/RESET', undefined, { root: true });
        await dispatch('ui/openDetails', 'card', { root: true });
      },
      async reset({ commit, dispatch }) {
        await dispatch('stopPolling');
        commit('RESET');
      },
    },
  };
}
