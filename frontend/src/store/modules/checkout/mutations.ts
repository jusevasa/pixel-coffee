import type { DeliveryField, DeliveryInput } from '@/domain/delivery/delivery.types';
import type { FieldErrors } from '@/domain/field-errors.types';
import type { Quote } from '@/services/types/quote';
import {
  type CardMeta,
  type CheckoutState,
  initialCheckoutState,
} from '@/store/modules/checkout/state';
import type { PayStep } from '@/store/types/pay-step';
import type { MutationHandlers } from '@/store/types/store-helpers';

export interface CheckoutMutations {
  SET_STEP: (step: PayStep) => void;
  SET_COMPLETED: (patch: Partial<CheckoutState['completed']>) => void;
  PATCH_DELIVERY: (patch: Partial<DeliveryInput>) => void;
  SET_SERVER_ERRORS: (errors: FieldErrors<DeliveryField>) => void;
  TOUCH_DELIVERY: (field: DeliveryField) => void;
  SET_DELIVERY_SUBMITTED: (value: boolean) => void;
  SET_TERMS: (value: boolean) => void;
  TOUCH_TERMS: () => void;
  SET_CARD_META: (meta: CardMeta | null) => void;
  SET_QUOTE: (payload: { quote: Quote; quotedFor: string }) => void;
  CLEAR_QUOTE: () => void;
  SET_QUOTE_ERROR: (message: string | null) => void;
  SET_QUOTING: (value: boolean) => void;
  SET_CART_EMPTIED: (value: boolean) => void;
  REOPEN_CARD: () => void;
  SETTLE: () => void;
  RESET_PROGRESS: () => void;
}

function withoutKeys(
  errors: FieldErrors<DeliveryField>,
  keys: string[],
): FieldErrors<DeliveryField> {
  const rest = { ...errors };
  for (const key of keys) delete rest[key as DeliveryField];
  return rest;
}

function forgetCard(state: CheckoutState): void {
  state.cardMeta = null;
  state.quote = null;
  state.quotedFor = null;
  state.acceptedTerms = false;
  state.termsTouched = false;
  state.completed = { ...state.completed, card: false };
}

export const checkoutMutations: MutationHandlers<CheckoutState, CheckoutMutations> = {
  SET_STEP(state, step) {
    state.step = step;
  },
  SET_COMPLETED(state, patch) {
    state.completed = { ...state.completed, ...patch };
  },
  PATCH_DELIVERY(state, patch) {
    Object.assign(state.delivery, patch);
    state.serverErrors = withoutKeys(state.serverErrors, Object.keys(patch));
  },
  SET_SERVER_ERRORS(state, errors) {
    state.serverErrors = errors;
  },
  TOUCH_DELIVERY(state, field) {
    state.deliveryTouched = { ...state.deliveryTouched, [field]: true };
  },
  SET_DELIVERY_SUBMITTED(state, value) {
    state.deliverySubmitted = value;
  },
  SET_TERMS(state, value) {
    state.acceptedTerms = value;
  },
  TOUCH_TERMS(state) {
    state.termsTouched = true;
  },
  SET_CARD_META(state, meta) {
    state.cardMeta = meta;
  },
  SET_QUOTE(state, payload) {
    state.quote = payload.quote;
    state.quotedFor = payload.quotedFor;
  },
  CLEAR_QUOTE(state) {
    state.quote = null;
    state.quotedFor = null;
  },
  SET_QUOTE_ERROR(state, message) {
    state.quoteError = message;
  },
  SET_QUOTING(state, value) {
    state.quoting = value;
  },
  SET_CART_EMPTIED(state, value) {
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
};
