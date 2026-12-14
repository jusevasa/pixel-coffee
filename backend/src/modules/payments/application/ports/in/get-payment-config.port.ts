import { PaymentClientConfig } from '@/modules/payments/domain/payment-client-config';
import { AppError } from '@/shared/app-error.types';
import { Result } from '@/shared/result.types';
import { UseCase } from '@/shared/use-case';

export interface GetPaymentConfigPort
  extends UseCase<void, Result<PaymentClientConfig, AppError>> {}

export const GET_PAYMENT_CONFIG_PORT = Symbol('GET_PAYMENT_CONFIG_PORT');
