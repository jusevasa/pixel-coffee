import type { PaymentConfig } from '@/services/types/payment-config';

export const PAYMENT_CONFIG_TTL_MS = 3_600_000;

interface CacheEntry {
  promise: Promise<PaymentConfig>;
  loadedAt: number;
}

export function createPaymentConfigLoader(
  load: () => Promise<PaymentConfig>,
  now: () => number = () => Date.now(),
): () => Promise<PaymentConfig> {
  let cached: CacheEntry | null = null;

  return () => {
    if (cached && now() - cached.loadedAt < PAYMENT_CONFIG_TTL_MS) return cached.promise;
    const promise = load();
    const entry: CacheEntry = { promise, loadedAt: now() };
    cached = entry;
    promise.catch(() => {
      if (cached === entry) cached = null;
    });
    return promise;
  };
}
