import { PaymentClientConfig } from '@/modules/payments/domain/payment-client-config';
import { UseCase } from '@/shared/ports/use-case.port';
import { AppError } from '@/shared/types/app-error.types';
import { Result } from '@/shared/types/result.types';

export interface GetPaymentConfigPort
  extends UseCase<void, Result<PaymentClientConfig, AppError>> {}

export const GET_PAYMENT_CONFIG_PORT = Symbol('GET_PAYMENT_CONFIG_PORT');
