import type { MutationTree } from 'vuex';
import type { DeliveryField, DeliveryInput } from '@/domain/delivery/delivery.types';
import type { FieldErrors } from '@/domain/field-errors.types';
import type { Quote } from '@/services/types/quote';
import {
  type CardMeta,
  type CheckoutState,
  initialCheckoutState,
} from '@/store/modules/checkout/state';
import type { PayStep } from '@/store/types/pay-step';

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

export const checkoutMutations: MutationTree<CheckoutState> = {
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
};
