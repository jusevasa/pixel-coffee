import { Inject, Injectable } from '@nestjs/common';
import { APP_CONFIG, AppConfig } from '@/config/app-config';
import {
  PAYMENT_EVENT_VERIFIER,
  PaymentEventVerifier,
} from '@/modules/payments/application/ports/out/payment-event-verifier.port';
import {
  PAYMENT_GATEWAY,
  PaymentGateway,
} from '@/modules/payments/application/ports/out/payment-gateway.port';
import { PaymentGatewayRegistry } from '@/modules/payments/application/ports/out/payment-gateway-registry.port';

@Injectable()
export class ConfiguredPaymentGatewayRegistry implements PaymentGatewayRegistry {
  private readonly gateways = new Map<string, PaymentGateway>();
  private readonly verifiers = new Map<string, PaymentEventVerifier>();
  private readonly activeGateway: PaymentGateway;

  constructor(
    @Inject(APP_CONFIG) config: AppConfig,
    @Inject(PAYMENT_GATEWAY) gateway: PaymentGateway,
    @Inject(PAYMENT_EVENT_VERIFIER) verifier: PaymentEventVerifier,
  ) {
    this.gateways.set(gateway.provider, gateway);
    this.verifiers.set(verifier.provider, verifier);
    const active = this.gateways.get(config.paymentProvider);
    if (!active) {
      throw new Error(`No hay una pasarela de pago registrada para ${config.paymentProvider}`);
    }
    this.activeGateway = active;
  }

  active(): PaymentGateway {
    return this.activeGateway;
  }

  get(provider: string): PaymentGateway | null {
    return this.gateways.get(provider) ?? null;
  }

  verifier(provider: string): PaymentEventVerifier | null {
    return this.verifiers.get(provider) ?? null;
  }
}
