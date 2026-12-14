export interface City {
  code: string;
  name: string;
  deliveryFeeInCents: number;
}

export interface DeliveryOptions {
  baseFeeInCents: number;
  cities: City[];
}
