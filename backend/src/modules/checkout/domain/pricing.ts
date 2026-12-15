import { BASE_FEE_IN_CENTS } from '@/modules/checkout/domain/cities.constants';
import { City } from '@/modules/checkout/domain/city.types';
import { PricedOrder } from '@/modules/checkout/domain/records/priced-order';

export function priceItems(input: {
  items: readonly { productId: string; quantity: number; unitPriceInCents: number }[];
  city: City;
}): PricedOrder {
  const items = input.items.map((item) => ({
    productId: item.productId,
    quantity: item.quantity,
    unitPriceInCents: item.unitPriceInCents,
    subtotalInCents: item.unitPriceInCents * item.quantity,
  }));
  const subtotalInCents = items.reduce((sum, item) => sum + item.subtotalInCents, 0);
  const deliveryFeeInCents = input.city.deliveryFeeInCents;
  return {
    items,
    amounts: {
      subtotalInCents,
      baseFeeInCents: BASE_FEE_IN_CENTS,
      deliveryFeeInCents,
      totalInCents: subtotalInCents + BASE_FEE_IN_CENTS + deliveryFeeInCents,
    },
  };
}
