import { Inject, Injectable } from '@nestjs/common';
import { GetAcceptanceTokensPort } from '@/modules/payments/application/ports/in/get-acceptance-tokens.port';
import {
  PAYMENT_GATEWAY,
  PaymentGateway,
} from '@/modules/payments/application/ports/out/payment-gateway.port';
import { AcceptanceTokens } from '@/modules/payments/domain/acceptance-tokens';
import { AppError } from '@/shared/app-error.types';
import { Result } from '@/shared/result.types';

@Injectable()
export class GetAcceptanceTokensUseCase implements GetAcceptanceTokensPort {
  constructor(@Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGateway) {}

  execute(): Promise<Result<AcceptanceTokens, AppError>> {
    return this.gateway.getAcceptanceTokens();
  }
}
