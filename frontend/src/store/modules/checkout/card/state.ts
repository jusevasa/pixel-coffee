import type { CardField } from '@/domain/card/card.types';

export interface CardState {
  number: string;
  holder: string;
  expiry: string;
  cvc: string;
  installments: number;
  touched: Partial<Record<CardField, boolean>>;
  submitted: boolean;
}

export function initialCardState(): CardState {
  return {
    number: '',
    holder: '',
    expiry: '',
    cvc: '',
    installments: 1,
    touched: {},
    submitted: false,
  };
}
