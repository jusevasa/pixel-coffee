import { isFinalStatus } from '@/domain/order/order-status';
import type { TransactionView } from '@/services/types/transaction-view';
import type { PaymentCtx } from '@/store/modules/payment/payment.types';

export function markMissing({ state, commit }: PaymentCtx, id: string): void {
  commit('SET_POLLING', 'notFound');
  if (state.transactionId === id) commit('CLEAR_TRANSACTION');
}

async function trackCurrent({ state, commit, dispatch }: PaymentCtx, view: TransactionView) {
  const settles = !isFinalStatus(state.status) && isFinalStatus(view.status);
  commit('SET_REFERENCE', view.reference);
  commit('SET_STATUS', view.status);
  if (!settles) return;
  commit('SETTLE');
  commit('checkout/SETTLE', undefined, { root: true });
  if (view.status === 'APPROVED') await dispatch('cart/clear', undefined, { root: true });
}

export async function applyView(ctx: PaymentCtx, view: TransactionView): Promise<void> {
  ctx.commit('SET_TRANSACTION', view);
  if (view.id === ctx.state.transactionId) await trackCurrent(ctx, view);
  await Promise.all(
    view.items.map(({ product }) =>
      ctx.dispatch(
        'catalog/applyStock',
        { productId: product.id, stock: product.stock },
        { root: true },
      ),
    ),
  );
}

export async function adopt(ctx: PaymentCtx, view: TransactionView): Promise<string> {
  ctx.commit('ADOPT_TRANSACTION', view.id);
  await applyView(ctx, view);
  return view.id;
}
