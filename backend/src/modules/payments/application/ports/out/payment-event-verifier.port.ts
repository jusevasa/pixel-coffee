import { PaymentEvent } from '@/modules/payments/domain/payment-event';
import { AppError } from '@/shared/types/app-error.types';
import { Result } from '@/shared/types/result.types';

export interface PaymentEventVerifier {
  readonly provider: string;
  verify(body: unknown, headerChecksum: string | undefined): Result<PaymentEvent | null, AppError>;
}

export const PAYMENT_EVENT_VERIFIER = Symbol('PAYMENT_EVENT_VERIFIER');
