import { CityCode } from '@/shared/enums/city-code.enum';
import { City } from '@/shared/interfaces/city.interface';

export const BASE_FEE_IN_CENTS = 300000;

const BOGOTA_FEE_IN_CENTS = 800000;
const OTHER_CITIES_FEE_IN_CENTS = 1400000;

export const CITIES: readonly City[] = [
  { code: CityCode.Bog, name: 'Bogotá', deliveryFeeInCents: BOGOTA_FEE_IN_CENTS },
  { code: CityCode.Mde, name: 'Medellín', deliveryFeeInCents: OTHER_CITIES_FEE_IN_CENTS },
  { code: CityCode.Clo, name: 'Cali', deliveryFeeInCents: OTHER_CITIES_FEE_IN_CENTS },
  { code: CityCode.Baq, name: 'Barranquilla', deliveryFeeInCents: OTHER_CITIES_FEE_IN_CENTS },
  { code: CityCode.Ctg, name: 'Cartagena', deliveryFeeInCents: OTHER_CITIES_FEE_IN_CENTS },
  { code: CityCode.Bga, name: 'Bucaramanga', deliveryFeeInCents: OTHER_CITIES_FEE_IN_CENTS },
  { code: CityCode.Pei, name: 'Pereira', deliveryFeeInCents: OTHER_CITIES_FEE_IN_CENTS },
  { code: CityCode.Mzl, name: 'Manizales', deliveryFeeInCents: OTHER_CITIES_FEE_IN_CENTS },
  { code: CityCode.Smr, name: 'Santa Marta', deliveryFeeInCents: OTHER_CITIES_FEE_IN_CENTS },
  { code: CityCode.Cuc, name: 'Cúcuta', deliveryFeeInCents: OTHER_CITIES_FEE_IN_CENTS },
];
