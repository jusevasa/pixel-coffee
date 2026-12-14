import { PaymentEventVerifier } from '@/modules/payments/application/ports/out/payment-event-verifier.port';
import { PaymentGateway } from '@/modules/payments/application/ports/out/payment-gateway.port';
import { PaymentGatewayRegistry } from '@/modules/payments/application/ports/out/payment-gateway-registry.port';

export class FakePaymentGatewayRegistry implements PaymentGatewayRegistry {
  private readonly gateways: Map<string, PaymentGateway>;
  private readonly verifiers: Map<string, PaymentEventVerifier>;

  constructor(
    gateways: PaymentGateway[],
    private readonly activeProvider: string = gateways[0]?.provider ?? '',
    verifiers: PaymentEventVerifier[] = [],
  ) {
    this.gateways = new Map(gateways.map((gateway) => [gateway.provider, gateway]));
    this.verifiers = new Map(verifiers.map((verifier) => [verifier.provider, verifier]));
  }

  active(): PaymentGateway {
    const gateway = this.gateways.get(this.activeProvider);
    if (!gateway) throw new Error(`No fake gateway for ${this.activeProvider}`);
    return gateway;
  }

  get(provider: string): PaymentGateway | null {
    return this.gateways.get(provider) ?? null;
  }

  verifier(provider: string): PaymentEventVerifier | null {
    return this.verifiers.get(provider) ?? null;
  }
}
