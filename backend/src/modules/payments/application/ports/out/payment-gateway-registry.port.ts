import { PaymentEventVerifier } from '@/modules/payments/application/ports/out/payment-event-verifier.port';
import { PaymentGateway } from '@/modules/payments/application/ports/out/payment-gateway.port';

export abstract class PaymentGatewayRegistry {
  abstract active(): PaymentGateway;
  abstract get(provider: string): PaymentGateway | null;
  abstract verifier(provider: string): PaymentEventVerifier | null;
}
