import { Module } from '@nestjs/common';
import { APP_CONFIG, AppConfig } from '@/config/app-config';
import { GET_ACCEPTANCE_TOKENS_PORT } from '@/modules/payments/application/ports/in/get-acceptance-tokens.port';
import { GET_PAYMENT_CONFIG_PORT } from '@/modules/payments/application/ports/in/get-payment-config.port';
import { PAYMENT_EVENT_VERIFIER } from '@/modules/payments/application/ports/out/payment-event-verifier.port';
import { PAYMENT_GATEWAY } from '@/modules/payments/application/ports/out/payment-gateway.port';
import { PAYMENT_GATEWAY_REGISTRY } from '@/modules/payments/application/ports/out/payment-gateway-registry.port';
import { GetAcceptanceTokensUseCase } from '@/modules/payments/application/use-cases/get-acceptance-tokens.use-case';
import { GetPaymentConfigUseCase } from '@/modules/payments/application/use-cases/get-payment-config.use-case';
import { ConfiguredPaymentGatewayRegistry } from '@/modules/payments/infrastructure/payment-gateway.registry';
import { WompiEventVerifier } from '@/modules/payments/infrastructure/wompi/wompi-event.verifier';
import { WompiPaymentGateway } from '@/modules/payments/infrastructure/wompi/wompi-payment.gateway';
import { PaymentsController } from '@/modules/payments/presentation/controllers/payments.controller';

@Module({
  controllers: [PaymentsController],
  providers: [
    {
      provide: PAYMENT_GATEWAY,
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig) => new WompiPaymentGateway(config.wompi, globalThis.fetch),
    },
    { provide: PAYMENT_EVENT_VERIFIER, useClass: WompiEventVerifier },
    { provide: PAYMENT_GATEWAY_REGISTRY, useClass: ConfiguredPaymentGatewayRegistry },
    { provide: GET_ACCEPTANCE_TOKENS_PORT, useClass: GetAcceptanceTokensUseCase },
    { provide: GET_PAYMENT_CONFIG_PORT, useClass: GetPaymentConfigUseCase },
  ],
  exports: [PAYMENT_GATEWAY_REGISTRY],
})
export class PaymentsModule {}
