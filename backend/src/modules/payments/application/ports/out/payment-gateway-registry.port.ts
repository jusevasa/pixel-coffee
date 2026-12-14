import { PaymentEventVerifier } from '@/modules/payments/application/ports/out/payment-event-verifier.port';
import { PaymentGateway } from '@/modules/payments/application/ports/out/payment-gateway.port';

export interface PaymentGatewayRegistry {
  active(): PaymentGateway;
  get(provider: string): PaymentGateway | null;
  verifier(provider: string): PaymentEventVerifier | null;
}

export const PAYMENT_GATEWAY_REGISTRY = Symbol('PAYMENT_GATEWAY_REGISTRY');
