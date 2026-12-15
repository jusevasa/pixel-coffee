import type { GetterTree } from 'vuex';
import type { CardField, CardInput } from '@/domain/card/card.types';
import { detectBrand, normalizeCardNumber } from '@/domain/card/card-number';
import { validateCard } from '@/domain/card/card-validation';
import type { CardState } from '@/store/modules/checkout/card/state';
import { pickVisible } from '@/store/modules/checkout/visible';
import type { RootState } from '@/store/types/root-state';
import type { StoreDeps } from '@/store/types/store-deps';

function toInput(state: CardState): CardInput {
  return {
    number: state.number,
    holder: state.holder,
    expiry: state.expiry,
    cvc: state.cvc,
    installments: state.installments,
  };
}

export function createCardGetters(deps: StoreDeps): GetterTree<CardState, RootState> {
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
