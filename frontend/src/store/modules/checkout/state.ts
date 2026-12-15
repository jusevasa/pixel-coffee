import type { CardBrand } from '@/domain/card/card.types';
import type { DeliveryField, DeliveryInput } from '@/domain/delivery/delivery.types';
import type { FieldErrors } from '@/domain/field-errors.types';
import type { Quote } from '@/services/types/quote';
import type { PayStep } from '@/store/types/pay-step';

export interface CardMeta {
  brand: CardBrand;
  last4: string;
  installments: number;
}

export interface CheckoutState {
  step: PayStep;
  completed: { delivery: boolean; card: boolean };
  delivery: DeliveryInput;
  deliveryTouched: Partial<Record<DeliveryField, boolean>>;
  deliverySubmitted: boolean;
  serverErrors: FieldErrors<DeliveryField>;
  acceptedTerms: boolean;
  termsTouched: boolean;
  cardMeta: CardMeta | null;
  quote: Quote | null;
  quotedFor: string | null;
  quoteError: string | null;
  quoting: boolean;
  cartEmptied: boolean;
}

function emptyDelivery(): DeliveryInput {
  return {
    fullName: '',
    email: '',
    phone: '',
    cityCode: '',
    addressLine: '',
    addressDetail: '',
  };
}

export function initialCheckoutState(): CheckoutState {
  return {
    step: 'delivery',
    completed: { delivery: false, card: false },
    delivery: emptyDelivery(),
    deliveryTouched: {},
    deliverySubmitted: false,
    serverErrors: {},
    acceptedTerms: false,
    termsTouched: false,
    cardMeta: null,
    quote: null,
    quotedFor: null,
    quoteError: null,
    quoting: false,
    cartEmptied: false,
  };
}
