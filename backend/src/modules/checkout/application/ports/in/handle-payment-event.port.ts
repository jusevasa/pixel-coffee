import { PaymentEvent } from '@/modules/payments/domain/payment-event';
import { AppError } from '@/shared/app-error.types';
import { Result } from '@/shared/result.types';
import { UseCase } from '@/shared/use-case';

export interface HandlePaymentEventPort extends UseCase<PaymentEvent, Result<void, AppError>> {}

export const HANDLE_PAYMENT_EVENT_PORT = Symbol('HANDLE_PAYMENT_EVENT_PORT');
