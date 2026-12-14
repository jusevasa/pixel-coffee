import { BASE_FEE_IN_CENTS } from '@/modules/checkout/domain/cities.constants';
import { City } from '@/modules/checkout/domain/city.types';
import { OrderAmounts } from '@/modules/checkout/domain/order-amounts.types';

export function priceOrder(input: {
  unitPriceInCents: number;
  quantity: number;
  city: City;
}): OrderAmounts {
  const subtotalInCents = input.unitPriceInCents * input.quantity;
  const deliveryFeeInCents = input.city.deliveryFeeInCents;
  return {
    unitPriceInCents: input.unitPriceInCents,
    subtotalInCents,
    baseFeeInCents: BASE_FEE_IN_CENTS,
    deliveryFeeInCents,
    totalInCents: subtotalInCents + BASE_FEE_IN_CENTS + deliveryFeeInCents,
  };
}
