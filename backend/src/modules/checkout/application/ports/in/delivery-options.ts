import { City } from '@/modules/checkout/domain/city.types';

export interface DeliveryOptions {
  baseFeeInCents: number;
  cities: readonly City[];
}
