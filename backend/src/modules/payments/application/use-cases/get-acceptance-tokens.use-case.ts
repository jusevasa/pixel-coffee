import { Inject, Injectable } from '@nestjs/common';
import { GetAcceptanceTokensPort } from '@/modules/payments/application/ports/in/get-acceptance-tokens.port';
import {
  PAYMENT_GATEWAY_REGISTRY,
  PaymentGatewayRegistry,
} from '@/modules/payments/application/ports/out/payment-gateway-registry.port';
import { AcceptanceTokens } from '@/modules/payments/domain/acceptance-tokens';
import { AppError } from '@/shared/types/app-error.types';
import { Result } from '@/shared/types/result.types';

@Injectable()
export class GetAcceptanceTokensUseCase implements GetAcceptanceTokensPort {
  constructor(
    @Inject(PAYMENT_GATEWAY_REGISTRY) private readonly registry: PaymentGatewayRegistry,
  ) {}

  execute(): Promise<Result<AcceptanceTokens, AppError>> {
    return this.registry.active().getAcceptanceTokens();
  }
}
