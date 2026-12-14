import { Inject, Injectable } from '@nestjs/common';
import { AppError } from '../../../shared/app-error';
import { Result } from '../../../shared/result';
import { PAYMENT_GATEWAY, PaymentGateway } from './payment-gateway.port';

@Injectable()
export class GetTokenizationKeyUseCase {
  constructor(@Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGateway) {}

  execute(): Promise<Result<string, AppError>> {
    return this.gateway.getTokenizationKey();
  }
}
