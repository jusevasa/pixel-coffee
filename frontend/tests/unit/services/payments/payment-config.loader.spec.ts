import { aPaymentConfig } from '@tests/support/factories/payment-config.factory';
import { describe, expect, it, vi } from 'vitest';
import {
  createPaymentConfigLoader,
  PAYMENT_CONFIG_TTL_MS,
} from '@/services/payments/payment-config.loader';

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

  it('reuses the config inside the TTL', async () => {
    const config = aPaymentConfig();
    const load = vi.fn().mockResolvedValue(config);
    let clock = 1_000;
    const loader = createPaymentConfigLoader(load, () => clock);
    await loader();
    clock += PAYMENT_CONFIG_TTL_MS - 1;
    expect(await loader()).toBe(config);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('fetches again once the TTL has passed', async () => {
    const first = aPaymentConfig();
    const second = aPaymentConfig();
    const load = vi.fn().mockResolvedValueOnce(first).mockResolvedValueOnce(second);
    let clock = 1_000;
    const loader = createPaymentConfigLoader(load, () => clock);
    expect(await loader()).toBe(first);
    clock += PAYMENT_CONFIG_TTL_MS;
    expect(await loader()).toBe(second);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('keeps the TTL at one hour', () => {
    expect(PAYMENT_CONFIG_TTL_MS).toBe(3_600_000);
  });
});
