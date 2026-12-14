import { loadConfig, loadDotEnv } from '../src/config/env';
import { WompiPaymentGateway } from '../src/modules/payments/infrastructure/wompi-payment.gateway';
import { systemClock } from '../src/shared/clock';

async function main(): Promise<void> {
  loadDotEnv();
  const config = loadConfig(process.env);
  const gateway = new WompiPaymentGateway(config.wompi, globalThis.fetch, systemClock);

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
