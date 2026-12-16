import { PaymentEvent } from '@/modules/payments/domain/interfaces/payment-event.interface';

export interface HandlePaymentEventCommand {
  event: PaymentEvent;
}
