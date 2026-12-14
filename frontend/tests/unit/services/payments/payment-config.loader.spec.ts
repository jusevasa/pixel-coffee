import { aPaymentConfig } from '@tests/support/factories/payment-config.factory';
import { describe, expect, it, vi } from 'vitest';
import { createPaymentConfigLoader } from '@/services/payments/payment-config.loader';

describe('createPaymentConfigLoader', () => {
  it('caches a successful config', async () => {
    const config = aPaymentConfig();
    const load = vi.fn().mockResolvedValue(config);
    const loader = createPaymentConfigLoader(load);
    expect(await loader()).toBe(config);
    expect(await loader()).toBe(config);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('does not cache a failure', async () => {
    const config = aPaymentConfig();
    const load = vi.fn().mockRejectedValueOnce(new Error('down')).mockResolvedValue(config);
    const loader = createPaymentConfigLoader(load);
    await expect(loader()).rejects.toThrow('down');
    expect(await loader()).toBe(config);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('shares one load between simultaneous calls', async () => {
    const config = aPaymentConfig();
    const load = vi.fn().mockResolvedValue(config);
    const loader = createPaymentConfigLoader(load);
    const [first, second] = await Promise.all([loader(), loader()]);
    expect(first).toBe(config);
    expect(second).toBe(config);
    expect(load).toHaveBeenCalledTimes(1);
  });
});
