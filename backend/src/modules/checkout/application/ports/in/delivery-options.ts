import { City } from '@/shared/interfaces/city.interface';

export interface DeliveryOptions {
  baseFeeInCents: number;
  cities: readonly City[];
}
