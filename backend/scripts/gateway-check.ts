import { loadConfig } from '@/config/load-config';
import { loadDotEnv } from '@/config/load-dot-env';
import { AcquirerPaymentGateway } from '@/modules/payments/infrastructure/gateways/acquirer/acquirer-payment.gateway';

async function main(): Promise<void> {
  loadDotEnv();
  const config = loadConfig(process.env);
  const gateway = new AcquirerPaymentGateway(config.acquirer, globalThis.fetch);

  const acceptance = await gateway.getAcceptanceTokens();
  console.log(acceptance.ok ? 'acceptance: ok' : `acceptance: fail (${acceptance.error.kind})`);

  const lookup = await gateway.findByReference('pc-check-inexistente');
  console.log(lookup.ok ? 'private key: ok' : `private key: fail (${lookup.error.kind})`);

  if (!acceptance.ok || !lookup.ok) process.exitCode = 1;
}

main().catch((error: unknown) => {
  console.log(`check aborted: ${error instanceof Error ? error.name : 'unknown error'}`);
  process.exitCode = 1;
});
