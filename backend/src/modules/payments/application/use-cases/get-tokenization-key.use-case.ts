import { Inject, Injectable } from '@nestjs/common';
import { GetTokenizationKeyPort } from '@/modules/payments/application/ports/in/get-tokenization-key.port';
import {
  PAYMENT_GATEWAY,
  PaymentGateway,
} from '@/modules/payments/application/ports/out/payment-gateway.port';
import { AppError } from '@/shared/app-error.types';
import { Result } from '@/shared/result.types';

@Injectable()
export class GetTokenizationKeyUseCase implements GetTokenizationKeyPort {
  constructor(@Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGateway) {}

  execute(): Promise<Result<string, AppError>> {
    return this.gateway.getTokenizationKey();
  }
}
