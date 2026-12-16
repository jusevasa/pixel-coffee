import type { CityCode } from '@/shared/enums/city-code.enum';

export interface City {
  code: CityCode;
  name: string;
  deliveryFeeInCents: number;
}
