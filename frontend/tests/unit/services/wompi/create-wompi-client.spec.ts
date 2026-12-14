import { compactDecrypt, exportSPKI, generateKeyPair } from 'jose';
import { describe, expect, it, vi } from 'vitest';
import type { AppConfig } from '@/config';
import { NetworkError } from '@/services/api/network.error';
import { createWompiClient } from '@/services/wompi/create-wompi-client';
import { WompiError } from '@/services/wompi/wompi.error';

const config: AppConfig = {
  apiBaseUrl: '/api/v1',
  wompiApiUrl: 'https://w.example/v1',
  wompiPublicKey: 'pub_test_x',
};

const card = {
  number: '4242424242424242',
  cvc: '123',
  expMonth: 12,
  expYear: 2029,
  holder: 'Laura Gómez',
};

interface Call {
  url: string;
  init: RequestInit | undefined;
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

async function setup(tokenResponse: () => Response) {
  const { publicKey, privateKey } = await generateKeyPair('RSA-OAEP-256', { extractable: true });
  const pem = await exportSPKI(publicKey);
  const calls: Call[] = [];
  const fetchFn = ((url: string, init?: RequestInit) => {
    calls.push({ url, init });
    return Promise.resolve(tokenResponse());
  }) as unknown as typeof fetch;
  const loadTokenizationKey = vi.fn().mockResolvedValue(pem);
  return {
    calls,
    privateKey,
    loadTokenizationKey,
    client: createWompiClient(config, loadTokenizationKey, fetchFn),
  };
}

const okToken = () => json(201, { data: { id: 'tok_test_1', brand: 'VISA', last_four: '4242' } });

describe('wompi client', () => {
  it('wompi tokenizeCard encrypts with the loaded key and posts only to Wompi', async () => {
    const { calls, privateKey, client, loadTokenizationKey } = await setup(okToken);
    await client.tokenizeCard(card);
    expect(loadTokenizationKey).toHaveBeenCalledTimes(1);
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe('https://w.example/v1/tokens/cards');
    expect(calls[0].init?.method).toBe('POST');
    expect(calls[0].init?.headers).toMatchObject({
      Authorization: 'Bearer pub_test_x',
      'Content-Type': 'application/json',
    });
    const { payload } = JSON.parse(calls[0].init?.body as string);
    const { plaintext, protectedHeader } = await compactDecrypt(payload, privateKey);
    expect(JSON.parse(new TextDecoder().decode(plaintext))).toEqual({
      number: '4242424242424242',
      cvc: '123',
      exp_month: '12',
      exp_year: '29',
      card_holder: 'Laura Gómez',
    });
    expect(protectedHeader).toEqual({ alg: 'RSA-OAEP-256', enc: 'A256GCM' });
  });

  it('tokenizeCard pads a single digit month to two digits', async () => {
    const { calls, privateKey, client } = await setup(okToken);
    await client.tokenizeCard({ ...card, expMonth: 3 });
    const { payload } = JSON.parse(calls[0].init?.body as string);
    const { plaintext } = await compactDecrypt(payload, privateKey);
    expect(JSON.parse(new TextDecoder().decode(plaintext)).exp_month).toBe('03');
  });

  it('tokenizeCard returns token, brand and last four', async () => {
    const { client } = await setup(okToken);
    await expect(client.tokenizeCard(card)).resolves.toEqual({
      token: 'tok_test_1',
      brand: 'VISA',
      lastFour: '4242',
    });
  });

  it('a Wompi validation error becomes WompiError with its messages', async () => {
    const { client } = await setup(() =>
      json(422, {
        error: { type: 'INPUT_VALIDATION_ERROR', messages: { number: ['El número no es válido'] } },
      }),
    );
    const error = await client.tokenizeCard(card).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(WompiError);
    expect(error).toMatchObject({ status: 422, messages: { number: ['El número no es válido'] } });
  });

  it('a Wompi error without usable messages has empty messages', async () => {
    const { client } = await setup(() => json(500, { error: { messages: 'nope' } }));
    const error = await client.tokenizeCard(card).catch((e: unknown) => e);
    expect(error).toMatchObject({ status: 500, messages: {} });
  });

  it('a non-JSON Wompi error has empty messages', async () => {
    const { client } = await setup(() => new Response('oops', { status: 502 }));
    const error = await client.tokenizeCard(card).catch((e: unknown) => e);
    expect(error).toMatchObject({ status: 502, messages: {} });
  });

  it('a failing key loader error propagates without calling Wompi', async () => {
    const failure = new NetworkError();
    const fetchFn = vi.fn();
    const error = await createWompiClient(config, () => Promise.reject(failure), fetchFn as never)
      .tokenizeCard(card)
      .catch((e: unknown) => e);
    expect(error).toBe(failure);
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('a rejected fetch becomes NetworkError', async () => {
    const { publicKey } = await generateKeyPair('RSA-OAEP-256', { extractable: true });
    const pem = await exportSPKI(publicKey);
    const fetchFn = (() => Promise.reject(new TypeError('failed'))) as unknown as typeof fetch;
    const error = await createWompiClient(config, () => Promise.resolve(pem), fetchFn)
      .tokenizeCard(card)
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(NetworkError);
  });

  it('the card number never appears in a thrown error', async () => {
    const { client } = await setup(() =>
      json(422, { error: { messages: { number: ['inválido'] } } }),
    );
    const error = (await client.tokenizeCard(card).catch((e: unknown) => e)) as Error;
    const dump = JSON.stringify(error, Object.getOwnPropertyNames(error));
    expect(error.message).not.toContain('4242424242424242');
    expect(dump).not.toContain('4242424242424242');
    expect(dump).not.toContain('123"');
  });

  it('uses the global fetch when none is injected', async () => {
    const original = globalThis.fetch;
    globalThis.fetch = (() => Promise.resolve(json(401, {}))) as unknown as typeof fetch;
    const { publicKey } = await generateKeyPair('RSA-OAEP-256', { extractable: true });
    const pem = await exportSPKI(publicKey);
    try {
      await expect(
        createWompiClient(config, () => Promise.resolve(pem)).tokenizeCard(card),
      ).rejects.toBeInstanceOf(WompiError);
    } finally {
      globalThis.fetch = original;
    }
  });
});
