import { FakePaymentGateway } from '@test/fakes/fake-payment-gateway';
import { AppConfig } from '@/config/app-config';
import { PaymentEventVerifier } from '@/modules/payments/application/ports/out/payment-event-verifier.port';
import { ConfiguredPaymentGatewayRegistry } from '@/modules/payments/infrastructure/gateways/payment-gateway.registry';
import { ok } from '@/shared/utils/result';

function verifierFor(provider: string): PaymentEventVerifier {
  return { provider, verify: () => ok(null) };
}

function configWith(paymentProvider: string): AppConfig {
  return { paymentProvider } as AppConfig;
}

describe('ConfiguredPaymentGatewayRegistry', () => {
  const gateway = new FakePaymentGateway('acquirer', 'Acquirer');
  const verifier = verifierFor('acquirer');

  it('serves the configured gateway as the active one', () => {
    const registry = new ConfiguredPaymentGatewayRegistry(
      configWith('acquirer'),
      gateway,
      verifier,
    );
    expect(registry.active()).toBe(gateway);
  });

  it('finds gateways and verifiers by provider name', () => {
    const registry = new ConfiguredPaymentGatewayRegistry(
      configWith('acquirer'),
      gateway,
      verifier,
    );
    expect(registry.get('acquirer')).toBe(gateway);
    expect(registry.verifier('acquirer')).toBe(verifier);
  });

  it('answers null for a provider it does not know, inherited object keys included', () => {
    const registry = new ConfiguredPaymentGatewayRegistry(
      configWith('acquirer'),
      gateway,
      verifier,
    );
    for (const provider of ['paypal', 'constructor', '__proto__', 'toString']) {
      expect(registry.get(provider)).toBeNull();
      expect(registry.verifier(provider)).toBeNull();
    }
  });

  it('refuses to start when the configured provider has no gateway', () => {
    expect(
      () => new ConfiguredPaymentGatewayRegistry(configWith('paypal'), gateway, verifier),
    ).toThrow('No hay una pasarela de pago registrada para paypal');
  });
});
