import type { CardBrand, CardField, CardInput } from '@/domain/card/card.types';
import { detectBrand, normalizeCardNumber } from '@/domain/card/card-number';
import { validateCard } from '@/domain/card/card-validation';
import type { FieldErrors } from '@/domain/field-errors.types';
import type { CardState } from '@/store/modules/checkout/card/state';
import { pickVisible } from '@/store/modules/checkout/visible';
import type { StoreDeps } from '@/store/types/store-deps';
import type { GetterHandlers } from '@/store/types/store-helpers';

export interface CardGetters {
  brand: CardBrand | null;
  errors: FieldErrors<CardField>;
  visibleErrors: FieldErrors<CardField>;
  valid: boolean;
  hasSecrets: boolean;
  isEmpty: boolean;
}

function toInput(state: CardState): CardInput {
  return {
    number: state.number,
    holder: state.holder,
    expiry: state.expiry,
    cvc: state.cvc,
    installments: state.installments,
  };
}

export function createCardGetters(deps: StoreDeps): GetterHandlers<CardState, CardGetters> {
  return {
    brand: (state) => detectBrand(normalizeCardNumber(state.number)),
    errors: (state) => validateCard(toInput(state), deps.now()),
    visibleErrors: (state, getters) =>
      pickVisible<CardField>(getters.errors, state.touched, state.submitted),
    valid: (_state, getters) => Object.keys(getters.errors).length === 0,
    hasSecrets: (state) => Boolean(state.number || state.expiry || state.cvc),
    isEmpty: (state) => !state.number && !state.holder && !state.expiry && !state.cvc,
  };
}
