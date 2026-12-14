import { Inject, Injectable } from '@nestjs/common';
import { AppError } from '../../../shared/app-error';
import { Result } from '../../../shared/result';
import { AcceptanceTokens, PAYMENT_GATEWAY, PaymentGateway } from './payment-gateway.port';

@Injectable()
export class GetAcceptanceTokensUseCase {
  constructor(@Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGateway) {}

  execute(): Promise<Result<AcceptanceTokens, AppError>> {
    return this.gateway.getAcceptanceTokens();
  }
}
