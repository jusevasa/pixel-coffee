import type { CityCode } from '@/shared/types/city-code.types';

export interface City {
  code: CityCode;
  name: string;
  deliveryFeeInCents: number;
}
