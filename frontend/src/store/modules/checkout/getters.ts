import { quoteKey } from '@/domain/checkout/quote-key';
import { validateTerms } from '@/domain/checkout/terms';
import type { DeliveryField } from '@/domain/delivery/delivery.types';
import { validateDelivery } from '@/domain/delivery/delivery-validation';
import type { FieldErrors } from '@/domain/field-errors.types';
import type { CheckoutState } from '@/store/modules/checkout/state';
import { STEP_GATES } from '@/store/modules/checkout/step-gates.map';
import { pickVisible } from '@/store/modules/checkout/visible';
import type { PayStep } from '@/store/types/pay-step';
import type { GetterHandlers } from '@/store/types/store-helpers';

export interface CheckoutGetters {
  deliveryErrors: FieldErrors<DeliveryField>;
  deliveryValid: boolean;
  visibleDeliveryErrors: FieldErrors<DeliveryField>;
  termsError: string | undefined;
  quoteFresh: boolean;
  canOpen: (step: PayStep) => boolean;
}

export const checkoutGetters: GetterHandlers<CheckoutState, CheckoutGetters> = {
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
  canOpen: (state, _getters, rootState) => (step) => STEP_GATES[step](state, rootState),
};
