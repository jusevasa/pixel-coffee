import { PaymentEvent } from '@/modules/payments/domain/interfaces/payment-event.interface';
import { AppError } from '@/shared/types/app-error.types';
import { Result } from '@/shared/types/result.types';

export abstract class PaymentEventVerifier {
  abstract readonly provider: string;
  abstract verify(
    body: unknown,
    headerChecksum: string | undefined,
  ): Result<PaymentEvent | null, AppError>;
}
