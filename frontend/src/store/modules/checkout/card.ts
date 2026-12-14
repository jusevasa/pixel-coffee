import type { Module } from 'vuex';
import type { CardField, CardInput } from '@/domain/card/card.types';
import { detectBrand, normalizeCardNumber } from '@/domain/card/card-number';
import { validateCard } from '@/domain/card/card-validation';
import { pickVisible } from '@/store/modules/visible';
import type { CardState } from '@/store/types/card-state';
import type { RootState } from '@/store/types/root-state';
import type { StoreDeps } from '@/store/types/store-deps';

function initialCardState(): CardState {
  return {
    number: '',
    holder: '',
    expiry: '',
    cvc: '',
    installments: 1,
    touched: {},
    submitted: false,
  };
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

export function createCardModule(deps: StoreDeps): Module<CardState, RootState> {
  return {
    namespaced: true,
    state: initialCardState,
    getters: {
      brand: (state) => detectBrand(normalizeCardNumber(state.number)),
      errors: (state) => validateCard(toInput(state), deps.now()),
      visibleErrors: (state, getters) =>
        pickVisible<CardField>(getters.errors, state.touched, state.submitted),
      valid: (_state, getters) => Object.keys(getters.errors).length === 0,
      hasSecrets: (state) => Boolean(state.number || state.expiry || state.cvc),
      isEmpty: (state) => !state.number && !state.holder && !state.expiry && !state.cvc,
    },
    mutations: {
      PATCH(state, patch: Partial<CardInput>) {
        Object.assign(state, patch);
      },
      TOUCH(state, field: CardField) {
        state.touched = { ...state.touched, [field]: true };
      },
      SET_SUBMITTED(state, value: boolean) {
        state.submitted = value;
      },
      WIPE(state) {
        state.number = '';
        state.expiry = '';
        state.cvc = '';
        state.touched = {};
        state.submitted = false;
      },
      RESET(state) {
        Object.assign(state, initialCardState());
      },
    },
    actions: {
      update({ commit }, patch: Partial<CardInput>) {
        commit('PATCH', patch);
      },
      touch({ commit }, field: CardField) {
        commit('TOUCH', field);
      },
      submit({ commit, getters }) {
        commit('SET_SUBMITTED', true);
        return getters.valid;
      },
      clear({ commit }) {
        commit('WIPE');
      },
    },
  };
}
