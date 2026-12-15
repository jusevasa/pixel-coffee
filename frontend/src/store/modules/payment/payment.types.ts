import type { ActionContext } from 'vuex';
import type { PaymentState } from '@/store/modules/payment/state';
import type { RootState } from '@/store/types/root-state';

export type PaymentCtx = ActionContext<PaymentState, RootState>;
