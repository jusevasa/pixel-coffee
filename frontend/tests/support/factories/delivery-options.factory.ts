import type { DeliveryOptions } from '@/services/types/delivery';

export function deliveryOptions(): DeliveryOptions {
  return {
    baseFeeInCents: 500000,
    cities: [
      { code: 'BOG', name: 'Bogotá', deliveryFeeInCents: 1000000 },
      { code: 'MDE', name: 'Medellín', deliveryFeeInCents: 1200000 },
    ],
  };
}
