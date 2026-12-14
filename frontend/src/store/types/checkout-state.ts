import type { CardBrand } from '@/domain/card/card.types';
import type { DeliveryField, DeliveryInput } from '@/domain/delivery/delivery.types';
import type { FieldErrors } from '@/domain/field-errors.types';
import type { Quote } from '@/services/types/quote';

export type CheckoutStep = 'product' | 'details' | 'summary' | 'result';

export interface CardMeta {
  brand: CardBrand;
  last4: string;
  installments: number;
}

export interface CheckoutState {
  productId: string | null;
  slug: string | null;
  quantity: number;
  step: CheckoutStep;
  delivery: DeliveryInput;
  deliveryTouched: Partial<Record<DeliveryField, boolean>>;
  deliverySubmitted: boolean;
  serverErrors: FieldErrors<DeliveryField>;
  cardMeta: CardMeta | null;
  quote: Quote | null;
  quoteError: string | null;
}
