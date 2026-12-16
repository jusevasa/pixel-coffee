import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AppConfig } from '@/config';
import { REQUEST_TIMEOUT_MS } from '@/services/api/api.constants';
import { ApiError } from '@/services/api/api.error';
import type { ApiClient } from '@/services/api/api-client.interface';
import { createApiClient } from '@/services/api/create-api-client';
import { createOrderKeys } from '@/services/api/create-order-keys';
import { NetworkError } from '@/services/api/network.error';
import { RequestAbortedError } from '@/services/api/request-aborted.error';
import type { RequestOptions } from '@/services/api/request-options.types';

const config: AppConfig = { apiBaseUrl: '/api/v1' };

interface Call {
  url: string;
  init: RequestInit | undefined;
}

function fakeFetch(respond: () => Response | Promise<Response>) {
  const calls: Call[] = [];
  const fetchFn = ((url: string, init?: RequestInit) => {
    calls.push({ url, init });
    return Promise.resolve(respond());
  }) as unknown as typeof fetch;
  return { calls, fetchFn };
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('api client', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('listProducts calls GET /api/v1/products and returns the array', async () => {
    const { calls, fetchFn } = fakeFetch(() => json(200, [{ slug: 'a' }]));
    const result = await createApiClient(
      { ...config, apiBaseUrl: '/api/v1' },
      fetchFn,
    ).listProducts();
    expect(result).toEqual([{ slug: 'a' }]);
    expect(calls[0].url).toBe('/api/v1/products');
    expect(calls[0].init?.method ?? 'GET').toBe('GET');
  });

  it('searchProducts sends the filters as a query string in order', async () => {
    const { calls, fetchFn } = fakeFetch(() => json(200, []));
    await createApiClient(config, fetchFn).searchProducts({
      q: 'colibrí',
      availability: 'low',
      maxPriceInCents: 7000000,
    });
    expect(calls[0].url).toBe(
      '/api/v1/products?q=colibr%C3%AD&availability=low&maxPriceInCents=7000000',
    );
  });

  it('searchProducts without filters calls /products', async () => {
    const { calls, fetchFn } = fakeFetch(() => json(200, []));
    await createApiClient(config, fetchFn).searchProducts({});
    expect(calls[0].url).toBe('/api/v1/products');
  });

  it('searchProducts rejects with RequestAbortedError when the caller aborts', async () => {
    const controller = new AbortController();
    controller.abort();
    const { fetchFn } = fakeFetch(() => json(200, []));
    await expect(
      createApiClient(config, fetchFn).searchProducts({}, { signal: controller.signal }),
    ).rejects.toBeInstanceOf(RequestAbortedError);
  });

  it('createTransaction sends the Idempotency-Key header and JSON body', async () => {
    const { calls, fetchFn } = fakeFetch(() => json(201, { id: 't1' }));
    const input = { productId: 'p1', quantity: 1 } as never;
    await createApiClient(config, fetchFn).createTransaction(
      input,
      '6f1c9a0e-7d34-4c5b-9d3e-0a1b2c3d4e5f',
    );
    expect(calls[0].url).toBe('/api/v1/transactions');
    expect(calls[0].init?.method).toBe('POST');
    expect(calls[0].init?.headers).toMatchObject({
      'Content-Type': 'application/json',
      'Idempotency-Key': '6f1c9a0e-7d34-4c5b-9d3e-0a1b2c3d4e5f',
    });
    expect(JSON.parse(calls[0].init?.body as string)).toEqual(input);
  });

  it('createTransaction remembers the accessToken and does not hand it to the caller', async () => {
    const orderKeys = createOrderKeys(null);
    const { fetchFn } = fakeFetch(() => json(201, { id: 't1', accessToken: 'key-1' }));
    const view = await createApiClient(config, fetchFn, orderKeys).createTransaction(
      {} as never,
      '6f1c9a0e-7d34-4c5b-9d3e-0a1b2c3d4e5f',
    );
    expect(view).toEqual({ id: 't1' });
    expect(orderKeys.find('t1')).toBe('key-1');
  });

  it('getTransaction sends the key of that order as a Bearer token, and none for other orders', async () => {
    const orderKeys = createOrderKeys(null);
    orderKeys.remember('t1', 'key-1');
    const { calls, fetchFn } = fakeFetch(() => json(200, { id: 't1' }));
    const client = createApiClient(config, fetchFn, orderKeys);
    await client.getTransaction('t1');
    await client.getTransaction('t2');
    expect(calls[0].init?.headers).toEqual({ Authorization: 'Bearer key-1' });
    expect(calls[1].init?.headers).toEqual({});
  });

  it('an error envelope becomes ApiError', async () => {
    const stock = fakeFetch(() =>
      json(409, { error: { code: 'OUT_OF_STOCK', message: 'Sin stock' } }),
    );
    const error = await createApiClient(config, stock.fetchFn)
      .getTransaction('x')
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 409,
      code: 'OUT_OF_STOCK',
      message: 'Sin stock',
      fields: {},
      shortages: [],
    });

    const invalid = fakeFetch(() =>
      json(400, {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Datos inválidos',
          fields: { 'customer.email': 'Correo inválido' },
        },
      }),
    );
    const fieldsError = await createApiClient(config, invalid.fetchFn)
      .quote({ items: [{ productId: 'p', quantity: 1 }], cityCode: 'c' })
      .catch((e: unknown) => e);
    expect((fieldsError as ApiError).fields).toEqual({ 'customer.email': 'Correo inválido' });
  });

  it('parses shortages and keeps only the well-formed entries', async () => {
    const { fetchFn } = fakeFetch(() =>
      json(409, {
        error: {
          code: 'OUT_OF_STOCK',
          message: 'Sin stock',
          shortages: [
            { productId: 'p1', requested: 3, available: 2 },
            { productId: 'p2', requested: '3', available: 0 },
            { requested: 1, available: 0 },
            null,
            { productId: 'p3', requested: 2, available: 0 },
          ],
        },
      }),
    );
    const error = await createApiClient(config, fetchFn)
      .quote({ items: [{ productId: 'p1', quantity: 3 }], cityCode: 'c' })
      .catch((e: unknown) => e);
    expect((error as ApiError).shortages).toEqual([
      { productId: 'p1', requested: 3, available: 2 },
      { productId: 'p3', requested: 2, available: 0 },
    ]);
  });

  it('a malformed shortages value becomes an empty list', async () => {
    const { fetchFn } = fakeFetch(() =>
      json(409, { error: { code: 'OUT_OF_STOCK', message: 'x', shortages: 'nope' } }),
    );
    const error = await createApiClient(config, fetchFn)
      .getTransaction('x')
      .catch((e: unknown) => e);
    expect((error as ApiError).shortages).toEqual([]);
  });

  it('a non-JSON error becomes ApiError with code HTTP_<status>', async () => {
    const { fetchFn } = fakeFetch(() => new Response('<html>Bad Gateway</html>', { status: 502 }));
    const error = await createApiClient(config, fetchFn)
      .listProducts()
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 502,
      code: 'HTTP_502',
      message: 'Algo salió mal. Intenta de nuevo.',
      fields: {},
    });
  });

  it('a JSON error without an envelope becomes ApiError with code HTTP_<status>', async () => {
    const { fetchFn } = fakeFetch(() => json(500, { error: 'boom' }));
    const error = await createApiClient(config, fetchFn)
      .listProducts()
      .catch((e: unknown) => e);
    expect(error).toMatchObject({ status: 500, code: 'HTTP_500' });
  });

  it('a rejected fetch becomes NetworkError', async () => {
    const fetchFn = (() => Promise.reject(new TypeError('failed'))) as unknown as typeof fetch;
    const error = await createApiClient(config, fetchFn)
      .listProducts()
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(NetworkError);
    expect((error as Error).message).toBe('No pudimos conectar con el servidor');
  });

  it('getProduct encodes the slug', async () => {
    const { calls, fetchFn } = fakeFetch(() => json(200, {}));
    await createApiClient(config, fetchFn).getProduct('a b/c');
    expect(calls[0].url).toBe('/api/v1/products/a%20b%2Fc');
  });

  it('exposes the remaining endpoints on their routes', async () => {
    const { calls, fetchFn } = fakeFetch(() => json(200, {}));
    const client = createApiClient(config, fetchFn);
    await client.getDeliveryOptions();
    await client.getAcceptanceTokens();
    await client.quote({ items: [{ productId: 'p', quantity: 2 }], cityCode: 'c' });
    await client.getTransaction('t 1');
    expect(calls.map((c) => c.url)).toEqual([
      '/api/v1/delivery/cities',
      '/api/v1/payments/acceptance-tokens',
      '/api/v1/transactions/quote',
      '/api/v1/transactions/t%201',
    ]);
    expect(calls[2].init?.method).toBe('POST');
  });

  it('getPaymentConfig reads /payments/config', async () => {
    const paymentConfig = {
      provider: 'acquirer',
      displayName: 'Acquirer',
      client: {
        publicKey: 'pub_test_x',
        apiUrl: 'https://pasarela.example.com/v1',
        encryptionKey: '-----BEGIN PUBLIC KEY-----\nabc\n-----END PUBLIC KEY-----',
      },
    };
    const { calls, fetchFn } = fakeFetch(() => json(200, paymentConfig));
    const client = createApiClient(config, fetchFn);
    await expect(client.getPaymentConfig()).resolves.toEqual(paymentConfig);
    expect(calls[0].url).toBe('/api/v1/payments/config');
    expect(calls[0].init?.method ?? 'GET').toBe('GET');
    expect(calls[0].init?.body).toBeUndefined();
  });

  it('every request carries a 15 s timeout signal', async () => {
    const timeout = vi.spyOn(AbortSignal, 'timeout');
    const { calls, fetchFn } = fakeFetch(() => json(200, { publicKey: 'k' }));
    const client = createApiClient(config, fetchFn);
    await client.listProducts();
    await client.getTransaction('t1');
    await client.quote({ items: [{ productId: 'p', quantity: 1 }], cityCode: 'c' });
    await client.createTransaction({} as never, 'k1');
    await client.getPaymentConfig();
    expect(REQUEST_TIMEOUT_MS).toBe(15_000);
    expect(timeout).toHaveBeenCalledTimes(5);
    expect(timeout).toHaveBeenCalledWith(15_000);
    for (const call of calls) expect(call.init?.signal).toBeInstanceOf(AbortSignal);
    expect(calls[3].init?.headers).toMatchObject({ 'Idempotency-Key': 'k1' });
  });

  it('a request that times out becomes NetworkError', async () => {
    const controller = new AbortController();
    vi.spyOn(AbortSignal, 'timeout').mockReturnValue(controller.signal);
    const fetchFn = ((_url: string, init?: RequestInit) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(init.signal?.reason));
      })) as unknown as typeof fetch;
    const pending = createApiClient(config, fetchFn)
      .getTransaction('t1')
      .catch((e: unknown) => e);
    controller.abort(new DOMException('The operation timed out.', 'TimeoutError'));
    const error = await pending;
    expect(error).toBeInstanceOf(NetworkError);
    expect((error as Error).message).toBe('No pudimos conectar con el servidor');
  });

  it('a response body cut by the timeout becomes NetworkError', async () => {
    const controller = new AbortController();
    vi.spyOn(AbortSignal, 'timeout').mockReturnValue(controller.signal);
    const response = {
      ok: true,
      status: 200,
      json: () => {
        controller.abort(new DOMException('The operation timed out.', 'TimeoutError'));
        return Promise.reject(controller.signal.reason);
      },
    } as unknown as Response;
    const fetchFn = (() => Promise.resolve(response)) as unknown as typeof fetch;
    const error = await createApiClient(config, fetchFn)
      .listProducts()
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(NetworkError);
  });

  it('a timeout while the response body is pending becomes NetworkError', async () => {
    const controller = new AbortController();
    vi.spyOn(AbortSignal, 'timeout').mockReturnValue(controller.signal);
    const fetchFn = ((_url: string, init?: RequestInit) =>
      Promise.resolve({
        ok: true,
        status: 200,
        json: () =>
          new Promise((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () => reject(init.signal?.reason));
          }),
      })) as unknown as typeof fetch;
    const pending = createApiClient(config, fetchFn)
      .listProducts()
      .catch((e: unknown) => e);
    await Promise.resolve();
    controller.abort(new DOMException('The operation timed out.', 'TimeoutError'));
    const error = await pending;
    expect(error).toBeInstanceOf(NetworkError);
  });

  describe('cancellation', () => {
    function pendingFetch(): { fetchFn: typeof fetch; signals: AbortSignal[] } {
      const signals: AbortSignal[] = [];
      const fetchFn = ((_url: string, init?: RequestInit) => {
        const signal = init?.signal as AbortSignal;
        signals.push(signal);
        return new Promise((_resolve, reject) => {
          signal.addEventListener('abort', () => reject(signal.reason));
        });
      }) as unknown as typeof fetch;
      return { fetchFn, signals };
    }

    it('an already aborted caller signal becomes RequestAbortedError', async () => {
      const controller = new AbortController();
      controller.abort();
      const { fetchFn } = pendingFetch();
      const error = await createApiClient(config, fetchFn)
        .listProducts({ signal: controller.signal })
        .catch((e: unknown) => e);
      expect(error).toBeInstanceOf(RequestAbortedError);
      expect((error as Error).name).toBe('RequestAbortedError');
    });

    it('a caller abort while fetch is pending becomes RequestAbortedError', async () => {
      const controller = new AbortController();
      const { fetchFn } = pendingFetch();
      const pending = createApiClient(config, fetchFn)
        .getTransaction('t1', { signal: controller.signal })
        .catch((e: unknown) => e);
      controller.abort();
      expect(await pending).toBeInstanceOf(RequestAbortedError);
    });

    it('a caller abort while the body is being read becomes RequestAbortedError', async () => {
      const controller = new AbortController();
      const response = {
        ok: true,
        status: 200,
        json: () => {
          controller.abort();
          return Promise.reject(controller.signal.reason);
        },
      } as unknown as Response;
      const fetchFn = (() => Promise.resolve(response)) as unknown as typeof fetch;
      const error = await createApiClient(config, fetchFn)
        .listProducts({ signal: controller.signal })
        .catch((e: unknown) => e);
      expect(error).toBeInstanceOf(RequestAbortedError);
    });

    it('a timeout with an untouched caller signal stays NetworkError', async () => {
      const timeout = new AbortController();
      vi.spyOn(AbortSignal, 'timeout').mockReturnValue(timeout.signal);
      const caller = new AbortController();
      const { fetchFn } = pendingFetch();
      const pending = createApiClient(config, fetchFn)
        .listProducts({ signal: caller.signal })
        .catch((e: unknown) => e);
      timeout.abort(new DOMException('The operation timed out.', 'TimeoutError'));
      const error = await pending;
      expect(error).toBeInstanceOf(NetworkError);
      expect(error).not.toBeInstanceOf(RequestAbortedError);
    });

    it.each([
      ['listProducts', (c: ApiClient, o: RequestOptions) => c.listProducts(o)],
      ['getProduct', (c: ApiClient, o: RequestOptions) => c.getProduct('a', o)],
      ['getDeliveryOptions', (c: ApiClient, o: RequestOptions) => c.getDeliveryOptions(o)],
      ['getAcceptanceTokens', (c: ApiClient, o: RequestOptions) => c.getAcceptanceTokens(o)],
      ['getPaymentConfig', (c: ApiClient, o: RequestOptions) => c.getPaymentConfig(o)],
      [
        'quote',
        (c: ApiClient, o: RequestOptions) =>
          c.quote({ items: [{ productId: 'p', quantity: 1 }], cityCode: 'c' }, o),
      ],
      [
        'createTransaction',
        (c: ApiClient, o: RequestOptions) => c.createTransaction({} as never, 'k1', o),
      ],
      ['getTransaction', (c: ApiClient, o: RequestOptions) => c.getTransaction('t1', o)],
    ])('%s forwards the caller signal to fetch', async (_name, call) => {
      const controller = new AbortController();
      const { fetchFn, signals } = pendingFetch();
      const pending = call(createApiClient(config, fetchFn), { signal: controller.signal }).catch(
        (e: unknown) => e,
      );
      expect(signals[0].aborted).toBe(false);
      controller.abort();
      expect(signals[0].aborted).toBe(true);
      expect(await pending).toBeInstanceOf(RequestAbortedError);
    });
  });

  it('uses the global fetch when none is injected', async () => {
    const original = globalThis.fetch;
    globalThis.fetch = (() => Promise.resolve(json(200, []))) as unknown as typeof fetch;
    try {
      await expect(createApiClient(config).listProducts()).resolves.toEqual([]);
    } finally {
      globalThis.fetch = original;
    }
  });
});
