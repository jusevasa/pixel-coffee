import { Module } from '@nestjs/common';
import { APP_CONFIG, AppConfig } from '@/config/app-config';
import { GetAcceptanceTokensUseCase } from './application/get-acceptance-tokens.use-case';
import { GetTokenizationKeyUseCase } from './application/get-tokenization-key.use-case';
import { PAYMENT_EVENT_VERIFIER } from './application/payment-event-verifier.port';
import { PAYMENT_GATEWAY } from './application/payment-gateway.port';
import { WompiEventVerifier } from './infrastructure/wompi-event.verifier';
import { WompiPaymentGateway } from './infrastructure/wompi-payment.gateway';
import { PaymentsController } from './interface/payments.controller';

@Module({
  controllers: [PaymentsController],
  providers: [
    {
      provide: PAYMENT_GATEWAY,
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig) => new WompiPaymentGateway(config.wompi, globalThis.fetch),
    },
    { provide: PAYMENT_EVENT_VERIFIER, useClass: WompiEventVerifier },
    GetAcceptanceTokensUseCase,
    GetTokenizationKeyUseCase,
  ],
  exports: [PAYMENT_GATEWAY, PAYMENT_EVENT_VERIFIER],
})
export class PaymentsModule {}
