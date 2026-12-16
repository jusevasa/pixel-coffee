import { PaymentEvent } from '@/modules/payments/domain/payment-event';
import { UseCase } from '@/shared/ports/use-case.port';
import { AppError } from '@/shared/types/app-error.types';
import { Result } from '@/shared/types/result.types';

export interface HandlePaymentEventPort extends UseCase<PaymentEvent, Result<void, AppError>> {}

export const HANDLE_PAYMENT_EVENT_PORT = Symbol('HANDLE_PAYMENT_EVENT_PORT');
