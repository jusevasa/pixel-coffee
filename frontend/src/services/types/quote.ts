export interface QuoteRequest {
  productId: string;
  quantity: number;
  cityCode: string;
}

export interface Quote {
  productId: string;
  quantity: number;
  cityCode: string;
  cityName: string;
  unitPriceInCents: number;
  subtotalInCents: number;
  baseFeeInCents: number;
  deliveryFeeInCents: number;
  totalInCents: number;
  currency: 'COP';
  available: number;
}
