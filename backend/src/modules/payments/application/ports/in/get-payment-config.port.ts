import { PaymentClientConfig } from '@/modules/payments/domain/interfaces/payment-client-config.interface';
import { UseCase } from '@/shared/ports/use-case.port';
import { AppError } from '@/shared/types/app-error.types';
import { Result } from '@/shared/types/result.types';

export abstract class GetPaymentConfigPort extends UseCase<
  void,
  Result<PaymentClientConfig, AppError>
> {}
