export type CardBrand = 'VISA' | 'MASTERCARD';

export type CardField = 'number' | 'holder' | 'expiry' | 'cvc' | 'installments';

export type CardInput = {
  number: string;
  holder: string;
  expiry: string;
  cvc: string;
  installments: number;
};
