import { aPaymentConfig } from '@tests/support/factories/payment-config.factory';
import { exportSPKI, generateKeyPair } from 'jose';
import { describe, expect, it, vi } from 'vitest';
import { createCardTokenizer } from '@/services/payments/create-card-tokenizer';
import { createPaymentConfigLoader } from '@/services/payments/payment-config.loader';
import { TokenizationRejectedError } from '@/services/payments/tokenization-rejected.error';
import { TokenizationUnavailableError } from '@/services/payments/tokenization-unavailable.error';

const card = { number: '4242424242424242', cvc: '123', expMonth: 12, expYear: 2029, holder: 'Ana' };

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

async function acquirerConfig() {
  const { publicKey } = await generateKeyPair('RSA-OAEP-256', { extractable: true });
  const encryptionKey = await exportSPKI(publicKey);
  return aPaymentConfig({
    client: { publicKey: 'pub_test_fake', apiUrl: 'https://w.example/v1', encryptionKey },
  });
}

describe('createCardTokenizer', () => {
  it('delegates to the factory of the provider in the config', async () => {
    const config = await acquirerConfig();
    const fetchFn = vi
      .fn()
      .mockResolvedValue(
        jsonResponse(201, { data: { id: 'tok_test_1', brand: 'VISA', last_four: '4242' } }),
      );
    const tokenizer = createCardTokenizer(() => Promise.resolve(config), fetchFn);
    await expect(tokenizer.tokenize(card)).resolves.toEqual({
      token: 'tok_test_1',
      brand: 'VISA',
      lastFour: '4242',
    });
    expect(fetchFn).toHaveBeenCalledWith('https://w.example/v1/tokens/cards', expect.anything());
  });

  it('throws TokenizationUnavailableError for a provider without a factory', async () => {
    const tokenizer = createCardTokenizer(() =>
      Promise.resolve(aPaymentConfig({ provider: 'unknown' })),
    );
    await expect(tokenizer.tokenize(card)).rejects.toBeInstanceOf(TokenizationUnavailableError);
  });

  it('throws TokenizationUnavailableError for an inherited property name', async () => {
    const tokenizer = createCardTokenizer(() =>
      Promise.resolve(aPaymentConfig({ provider: 'constructor' })),
    );
    await expect(tokenizer.tokenize(card)).rejects.toBeInstanceOf(TokenizationUnavailableError);
  });

  it('throws TokenizationUnavailableError when the config cannot be loaded', async () => {
    const tokenizer = createCardTokenizer(() => Promise.reject(new Error('down')));
    await expect(tokenizer.tokenize(card)).rejects.toBeInstanceOf(TokenizationUnavailableError);
  });

  it('uses the global fetch when none is injected', async () => {
    const config = await acquirerConfig();
    const original = globalThis.fetch;
    globalThis.fetch = (() => Promise.resolve(jsonResponse(401, {}))) as unknown as typeof fetch;
    try {
      const tokenizer = createCardTokenizer(() => Promise.resolve(config));
      await expect(tokenizer.tokenize(card)).rejects.toBeInstanceOf(TokenizationRejectedError);
    } finally {
      globalThis.fetch = original;
    }
  });

  it('retries the config on the next tokenize after a load failure', async () => {
    const config = await acquirerConfig();
    const load = vi.fn().mockRejectedValueOnce(new Error('down')).mockResolvedValue(config);
    const fetchFn = vi
      .fn()
      .mockResolvedValue(
        jsonResponse(201, { data: { id: 'tok_test_1', brand: 'VISA', last_four: '4242' } }),
      );
    const tokenizer = createCardTokenizer(createPaymentConfigLoader(load), fetchFn);
    await expect(tokenizer.tokenize(card)).rejects.toBeInstanceOf(TokenizationUnavailableError);
    await expect(tokenizer.tokenize(card)).resolves.toMatchObject({ token: 'tok_test_1' });
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(load).toHaveBeenCalledTimes(2);
  });
});
