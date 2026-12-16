import { compactDecrypt, exportSPKI, generateKeyPair } from 'jose';
import { describe, expect, it } from 'vitest';
import { createAcquirerCardTokenizer } from '@/services/payments/acquirer/acquirer-card-tokenizer';
import { TokenizationRejectedError } from '@/services/payments/tokenization-rejected.error';
import { TokenizationUnavailableError } from '@/services/payments/tokenization-unavailable.error';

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
  const encryptionKey = await exportSPKI(publicKey);
  const calls: Call[] = [];
  const fetchFn = ((url: string, init?: RequestInit) => {
    calls.push({ url, init });
    return Promise.resolve(tokenResponse());
  }) as unknown as typeof fetch;
  const client = { publicKey: 'pub_test_x', apiUrl: 'https://w.example/v1', encryptionKey };
  return { calls, privateKey, client, tokenizer: createAcquirerCardTokenizer(client, fetchFn) };
}

const okToken = () => json(201, { data: { id: 'tok_test_1', brand: 'VISA', last_four: '4242' } });

describe('acquirer card tokenizer', () => {
  it('encrypts with the encryption key and posts only to the gateway', async () => {
    const { calls, privateKey, tokenizer } = await setup(okToken);
    await tokenizer.tokenize(card);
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

  it('pads a single digit month to two digits', async () => {
    const { calls, privateKey, tokenizer } = await setup(okToken);
    await tokenizer.tokenize({ ...card, expMonth: 3 });
    const { payload } = JSON.parse(calls[0].init?.body as string);
    const { plaintext } = await compactDecrypt(payload, privateKey);
    expect(JSON.parse(new TextDecoder().decode(plaintext)).exp_month).toBe('03');
  });

  it('returns token, brand and last four', async () => {
    const { tokenizer } = await setup(okToken);
    await expect(tokenizer.tokenize(card)).resolves.toEqual({
      token: 'tok_test_1',
      brand: 'VISA',
      lastFour: '4242',
    });
  });

  it('a 4xx answer becomes TokenizationRejectedError with its status', async () => {
    const { tokenizer } = await setup(() =>
      json(422, { error: { messages: { number: ['El número no es válido'] } } }),
    );
    const error = await tokenizer.tokenize(card).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(TokenizationRejectedError);
    expect(error).toMatchObject({ status: 422 });
  });

  it('a 5xx answer becomes TokenizationUnavailableError', async () => {
    const { tokenizer } = await setup(() => new Response('oops', { status: 502 }));
    const error = await tokenizer.tokenize(card).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(TokenizationUnavailableError);
  });

  it('a rejected fetch becomes TokenizationUnavailableError', async () => {
    const { client } = await setup(okToken);
    const fetchFn = (() => Promise.reject(new TypeError('failed'))) as unknown as typeof fetch;
    const error = await createAcquirerCardTokenizer(client, fetchFn)
      .tokenize(card)
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(TokenizationUnavailableError);
  });

  it('an incomplete client config becomes TokenizationUnavailableError without calling the gateway', async () => {
    const { calls, client } = await setup(okToken);
    const fetchFn = (() => {
      calls.push({ url: 'x', init: undefined });
      return Promise.resolve(okToken());
    }) as unknown as typeof fetch;
    const error = await createAcquirerCardTokenizer({ ...client, encryptionKey: '' }, fetchFn)
      .tokenize(card)
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(TokenizationUnavailableError);
    expect(calls).toHaveLength(0);
  });

  it('the card number never appears in a thrown error', async () => {
    const { tokenizer } = await setup(() =>
      json(422, { error: { messages: { number: ['inválido'] } } }),
    );
    const error = (await tokenizer.tokenize(card).catch((e: unknown) => e)) as Error;
    const dump = JSON.stringify(error, Object.getOwnPropertyNames(error));
    expect(error.message).not.toContain('4242424242424242');
    expect(dump).not.toContain('4242424242424242');
    expect(dump).not.toContain('123"');
  });
});
