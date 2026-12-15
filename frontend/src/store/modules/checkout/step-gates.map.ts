import type { CheckoutState } from '@/store/modules/checkout/state';
import type { PayStep } from '@/store/types/pay-step';
import type { RootState } from '@/store/types/root-state';

type StepGate = (state: CheckoutState, rootState: RootState) => boolean;

export const STEP_GATES: Readonly<Record<PayStep, StepGate>> = {
  delivery: () => true,
  card: (state) => state.completed.delivery,
  review: (state, rootState) =>
    state.completed.delivery && state.completed.card && rootState.payment.cardToken !== null,
};
