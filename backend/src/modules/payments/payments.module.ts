import { Module } from '@nestjs/common';
import { APP_CONFIG, AppConfig } from '@/config/app-config';
import { GetAcceptanceTokensPort } from '@/modules/payments/application/ports/in/get-acceptance-tokens.port';
import { GetPaymentConfigPort } from '@/modules/payments/application/ports/in/get-payment-config.port';
import { PaymentEventVerifier } from '@/modules/payments/application/ports/out/payment-event-verifier.port';
import { PaymentGateway } from '@/modules/payments/application/ports/out/payment-gateway.port';
import { PaymentGatewayRegistry } from '@/modules/payments/application/ports/out/payment-gateway-registry.port';
import { GetAcceptanceTokensUseCase } from '@/modules/payments/application/use-cases/get-acceptance-tokens.use-case';
import { GetPaymentConfigUseCase } from '@/modules/payments/application/use-cases/get-payment-config.use-case';
import { AcquirerEventVerifier } from '@/modules/payments/infrastructure/gateways/acquirer/acquirer-event.verifier';
import { AcquirerPaymentGateway } from '@/modules/payments/infrastructure/gateways/acquirer/acquirer-payment.gateway';
import { ConfiguredPaymentGatewayRegistry } from '@/modules/payments/infrastructure/gateways/payment-gateway.registry';
import { PaymentsController } from '@/modules/payments/presentation/controllers/payments.controller';

@Module({
  controllers: [PaymentsController],
  providers: [
    {
      provide: PaymentGateway,
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig) =>
        new AcquirerPaymentGateway(config.acquirer, globalThis.fetch),
    },
    { provide: PaymentEventVerifier, useClass: AcquirerEventVerifier },
    { provide: PaymentGatewayRegistry, useClass: ConfiguredPaymentGatewayRegistry },
    { provide: GetAcceptanceTokensPort, useClass: GetAcceptanceTokensUseCase },
    { provide: GetPaymentConfigPort, useClass: GetPaymentConfigUseCase },
  ],
  exports: [PaymentGatewayRegistry],
})
export class PaymentsModule {}
