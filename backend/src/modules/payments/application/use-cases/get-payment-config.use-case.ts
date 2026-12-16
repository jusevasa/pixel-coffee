import { Inject, Injectable } from '@nestjs/common';
import { GetPaymentConfigPort } from '@/modules/payments/application/ports/in/get-payment-config.port';
import { PaymentGatewayRegistry } from '@/modules/payments/application/ports/out/payment-gateway-registry.port';
import { PaymentClientConfig } from '@/modules/payments/domain/interfaces/payment-client-config.interface';
import { AppError } from '@/shared/types/app-error.types';
import { Result } from '@/shared/types/result.types';
import { map } from '@/shared/utils/result';

@Injectable()
export class GetPaymentConfigUseCase implements GetPaymentConfigPort {
  constructor(private readonly registry: PaymentGatewayRegistry) {}

  async execute(): Promise<Result<PaymentClientConfig, AppError>> {
    const gateway = this.registry.active();
    const client = await gateway.getClientConfig();
    return map(client, (values) => ({
      provider: gateway.provider,
      displayName: gateway.displayName,
      client: values,
    }));
  }
}
