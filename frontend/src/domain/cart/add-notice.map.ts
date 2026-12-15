import { cappedNotice, FULL_CART_NOTICE } from '@/domain/cart/cart-copy';
import type { AddResult } from '@/store/modules/cart';

export const ADD_NOTICE: Readonly<Record<AddResult, (cap: number) => string | null>> = {
  added: () => null,
  capped: cappedNotice,
  full: () => FULL_CART_NOTICE,
};
