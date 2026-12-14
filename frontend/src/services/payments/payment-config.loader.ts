import type { PaymentConfig } from '@/services/types/payment-config';

export function createPaymentConfigLoader(
  load: () => Promise<PaymentConfig>,
): () => Promise<PaymentConfig> {
  let cached: Promise<PaymentConfig> | null = null;

  return () => {
    if (!cached) {
      const pending = load();
      cached = pending;
      pending.catch(() => {
        if (cached === pending) cached = null;
      });
    }
    return cached;
  };
}
