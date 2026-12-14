export type CityCode =
  'BOG' | 'MDE' | 'CLO' | 'BAQ' | 'CTG' | 'BGA' | 'PEI' | 'MZL' | 'SMR' | 'CUC';

export interface City {
  code: CityCode;
  name: string;
  deliveryFeeInCents: number;
}

export const BASE_FEE_IN_CENTS = 300000;

const BOGOTA_FEE_IN_CENTS = 800000;
const OTHER_CITIES_FEE_IN_CENTS = 1400000;

export const CITIES: readonly City[] = [
  { code: 'BOG', name: 'Bogotá', deliveryFeeInCents: BOGOTA_FEE_IN_CENTS },
  { code: 'MDE', name: 'Medellín', deliveryFeeInCents: OTHER_CITIES_FEE_IN_CENTS },
  { code: 'CLO', name: 'Cali', deliveryFeeInCents: OTHER_CITIES_FEE_IN_CENTS },
  { code: 'BAQ', name: 'Barranquilla', deliveryFeeInCents: OTHER_CITIES_FEE_IN_CENTS },
  { code: 'CTG', name: 'Cartagena', deliveryFeeInCents: OTHER_CITIES_FEE_IN_CENTS },
  { code: 'BGA', name: 'Bucaramanga', deliveryFeeInCents: OTHER_CITIES_FEE_IN_CENTS },
  { code: 'PEI', name: 'Pereira', deliveryFeeInCents: OTHER_CITIES_FEE_IN_CENTS },
  { code: 'MZL', name: 'Manizales', deliveryFeeInCents: OTHER_CITIES_FEE_IN_CENTS },
  { code: 'SMR', name: 'Santa Marta', deliveryFeeInCents: OTHER_CITIES_FEE_IN_CENTS },
  { code: 'CUC', name: 'Cúcuta', deliveryFeeInCents: OTHER_CITIES_FEE_IN_CENTS },
];
