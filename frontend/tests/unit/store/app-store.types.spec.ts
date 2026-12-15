import { aStore } from '@tests/support/factories/store.factory';
import { describe, expectTypeOf, it } from 'vitest';
import type { CartLine } from '@/domain/cart/cart-line';
import type { RequestOptions } from '@/services/api/request-options.types';
import type { OrderItemInput } from '@/services/types/order-item';
import { useAppStore } from '@/store';
import type { AddResult } from '@/store/modules/cart/add-result';
import type { CartItem } from '@/store/modules/cart/state';
import type { AppActions, AppGetters, AppMutations, AppStore } from '@/store/types/app-store';
import type { PayStep } from '@/store/types/pay-step';
import type { DispatchResult } from '@/store/types/store-helpers';

describe('app store contracts', () => {
  it('types getters, actions and mutations by their namespaced names', () => {
    expectTypeOf<AppGetters['cart/lines']>().toEqualTypeOf<CartLine[]>();
    expectTypeOf<AppGetters['cart/capFor']>().toEqualTypeOf<(productId: string) => number>();
    expectTypeOf<Parameters<AppActions['cart/add']>>().toEqualTypeOf<[payload: OrderItemInput]>();
    expectTypeOf<DispatchResult<AppActions['cart/add']>>().toEqualTypeOf<Promise<AddResult>>();
    expectTypeOf<'ui/openCrat'>().not.toMatchTypeOf<keyof AppActions>();
    expectTypeOf<'cart/nope'>().not.toMatchTypeOf<keyof AppGetters>();
    expectTypeOf<Parameters<AppMutations['HYDRATE_CART']>>().toEqualTypeOf<[items: CartItem[]]>();
    expectTypeOf<Parameters<AppActions['catalog/fetchProducts']>>().toEqualTypeOf<
      [options?: RequestOptions]
    >();
  });

  it('types checkout, card and payment contracts', () => {
    expectTypeOf<AppGetters['checkout/card/hasSecrets']>().toEqualTypeOf<boolean>();
    expectTypeOf<AppGetters['payment/canPay']>().toEqualTypeOf<boolean>();
    expectTypeOf<Parameters<AppActions['payment/reset']>>().toEqualTypeOf<[]>();
    expectTypeOf<Parameters<AppActions['checkout/editStep']>>().toEqualTypeOf<[payload: PayStep]>();
    expectTypeOf<'checkout/hasSecrets'>().not.toMatchTypeOf<keyof AppGetters>();
  });

  it('types the store the app creates and injects', () => {
    expectTypeOf(useAppStore).returns.toEqualTypeOf<AppStore>();
    expectTypeOf(aStore().store.getters['cart/totalCopies']).toEqualTypeOf<number>();
    expectTypeOf(aStore().store).toEqualTypeOf<AppStore>();
  });
});
