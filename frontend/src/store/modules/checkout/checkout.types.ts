import type { ActionContext } from 'vuex';
import type { CheckoutState } from '@/store/modules/checkout/state';
import type { RootState } from '@/store/types/root-state';

export type CheckoutCtx = ActionContext<CheckoutState, RootState>;
