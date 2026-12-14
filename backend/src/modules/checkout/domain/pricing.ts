import { BASE_FEE_IN_CENTS, City } from './cities';

export interface OrderAmounts {
  unitPriceInCents: number;
  subtotalInCents: number;
  baseFeeInCents: number;
  deliveryFeeInCents: number;
  totalInCents: number;
}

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
