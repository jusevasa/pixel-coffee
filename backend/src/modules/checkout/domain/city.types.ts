export type CityCode =
  'BOG' | 'MDE' | 'CLO' | 'BAQ' | 'CTG' | 'BGA' | 'PEI' | 'MZL' | 'SMR' | 'CUC';

export interface City {
  code: CityCode;
  name: string;
  deliveryFeeInCents: number;
}
