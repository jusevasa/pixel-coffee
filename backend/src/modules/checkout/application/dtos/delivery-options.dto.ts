import { City } from '@/shared/interfaces/city.interface';

export interface DeliveryOptionsDto {
  baseFeeInCents: number;
  cities: readonly City[];
}
