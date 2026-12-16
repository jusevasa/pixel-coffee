import { Logger } from '@nestjs/common';
import { AppConfig } from '@/config/app-config';
import { ChargeRequest } from '@/modules/payments/domain/interfaces/charge-request.interface';
import { AcquirerPaymentGateway } from '@/modules/payments/infrastructure/gateways/acquirer/acquirer-payment.gateway';
import { signIntegrity } from '@/modules/payments/infrastructure/gateways/acquirer/acquirer-signatures';

const config: AppConfig['acquirer'] = {
  displayName: 'la pasarela de pago',
  apiUrl: 'https://acquirer.test/v1',
  publicKey: 'pub_x',
  privateKey: 'prv_x',
  integritySecret: 'integrity_x',
  eventsSecret: 'events_x',
};

interface Captured {
  url: string;
  init: RequestInit;
}

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function fakeFetch(respond: () => Response | Promise<Response>): {
  fetchFn: typeof fetch;
  calls: Captured[];
} {
  const calls: Captured[] = [];
  const fetchFn = ((url: string, init?: RequestInit) => {
    calls.push({ url, init: init ?? {} });
    return Promise.resolve(respond());
  }) as typeof fetch;
  return { fetchFn, calls };
}

const merchantInfo = {
  data: {
    presigned_acceptance: { acceptance_token: 'acc_tok', permalink: 'https://w.test/acc.pdf' },
    presigned_personal_data_auth: {
      acceptance_token: 'per_tok',
      permalink: 'https://w.test/per.pdf',
    },
  },
};

const transactionBody = {
  data: {
    id: 'tx-1',
    reference: 'PC-000001-3F9A1C',
    status: 'PENDING',
    status_message: null,
    amount_in_cents: 9300000,
    currency: 'COP',
  },
};

const charge: ChargeRequest = {
  reference: 'PC-000001-3F9A1C',
  amountInCents: 9300000,
  customerEmail: 'ana@example.com',
  customerFullName: 'Ana Pérez',
  customerPhone: '3001234567',
  cardToken: 'tok_card',
  installments: 3,
  acceptanceToken: 'acc_tok',
  personalAuthToken: 'per_tok',
};

describe('AcquirerPaymentGateway', () => {
  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('charge sends the signed body with the private key', async () => {
    const { fetchFn, calls } = fakeFetch(() => jsonResponse(201, transactionBody));
    const gateway = new AcquirerPaymentGateway(config, fetchFn);

    const result = await gateway.charge(charge);

    expect(result).toEqual({
      ok: true,
      value: {
        id: 'tx-1',
        reference: 'PC-000001-3F9A1C',
        status: 'PENDING',
        statusMessage: null,
        amountInCents: 9300000,
        currency: 'COP',
      },
    });
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe('https://acquirer.test/v1/transactions');
    expect(calls[0].init.method).toBe('POST');
    const headers = calls[0].init.headers as Record<string, string>;
    expect(headers.authorization).toBe('Bearer prv_x');
    expect(headers['content-type']).toBe('application/json');
    const sent: unknown = JSON.parse(calls[0].init.body as string);
    expect(sent).toEqual({
      acceptance_token: 'acc_tok',
      accept_personal_auth: 'per_tok',
      amount_in_cents: 9300000,
      currency: 'COP',
      signature: signIntegrity(
        { reference: 'PC-000001-3F9A1C', amountInCents: 9300000, currency: 'COP' },
        'integrity_x',
      ),
      customer_email: 'ana@example.com',
      reference: 'PC-000001-3F9A1C',
      payment_method: { type: 'CARD', token: 'tok_card', installments: 3 },
      customer_data: { full_name: 'Ana Pérez', phone_number: '573001234567' },
    });
  });

  it('charge maps 422 to PaymentRejected and 503 to GatewayUnavailable', async () => {
    const rejected = fakeFetch(() =>
      jsonResponse(422, { error: { type: 'INPUT_VALIDATION_ERROR', messages: { x: ['mal'] } } }),
    );
    const r422 = await new AcquirerPaymentGateway(config, rejected.fetchFn).charge(charge);
    expect(r422.ok).toBe(false);
    if (!r422.ok) expect(r422.error.kind).toBe('PaymentRejected');

    const down = fakeFetch(() => jsonResponse(503, {}));
    const r503 = await new AcquirerPaymentGateway(config, down.fetchFn).charge(charge);
    expect(r503.ok).toBe(false);
    if (!r503.ok) expect(r503.error.kind).toBe('GatewayUnavailable');
    expect(down.calls).toHaveLength(1);
  });

  it.each([401, 403])('charge maps %i to GatewayUnavailable', async (status) => {
    const { fetchFn } = fakeFetch(() => jsonResponse(status, {}));
    const result = await new AcquirerPaymentGateway(config, fetchFn).charge(charge);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.kind).toBe('GatewayUnavailable');
  });

  it('charge maps a timeout to GatewayUnavailable', async () => {
    const { fetchFn } = fakeFetch(() => {
      throw new DOMException('timed out', 'TimeoutError');
    });
    const result = await new AcquirerPaymentGateway(config, fetchFn).charge(charge);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.kind).toBe('GatewayUnavailable');
  });

  it('charge passes an abort signal to fetch', async () => {
    const { fetchFn, calls } = fakeFetch(() => jsonResponse(201, transactionBody));
    await new AcquirerPaymentGateway(config, fetchFn).charge(charge);
    expect(calls[0].init.signal).toBeInstanceOf(AbortSignal);
  });

  it('an unknown status becomes GatewayUnavailable', async () => {
    const { fetchFn } = fakeFetch(() =>
      jsonResponse(200, { data: { ...transactionBody.data, status: 'WEIRD' } }),
    );
    const result = await new AcquirerPaymentGateway(config, fetchFn).findById('tx-1');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.kind).toBe('GatewayUnavailable');
  });

  it('a transaction without amount or currency becomes GatewayUnavailable', async () => {
    const { amount_in_cents: _amount, ...withoutAmount } = transactionBody.data;
    const { currency: _currency, ...withoutCurrency } = transactionBody.data;
    for (const data of [withoutAmount, withoutCurrency]) {
      const { fetchFn } = fakeFetch(() => jsonResponse(200, { data }));
      const result = await new AcquirerPaymentGateway(config, fetchFn).findById('tx-1');
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.kind).toBe('GatewayUnavailable');
    }
  });

  it('findById reads the transaction with the private key', async () => {
    const { fetchFn, calls } = fakeFetch(() =>
      jsonResponse(200, { data: { ...transactionBody.data, status: 'APPROVED' } }),
    );
    const result = await new AcquirerPaymentGateway(config, fetchFn).findById('tx-1');
    expect(result).toEqual({
      ok: true,
      value: {
        id: 'tx-1',
        reference: 'PC-000001-3F9A1C',
        status: 'APPROVED',
        statusMessage: null,
        amountInCents: 9300000,
        currency: 'COP',
      },
    });
    expect(calls[0].url).toBe('https://acquirer.test/v1/transactions/tx-1');
    expect((calls[0].init.headers as Record<string, string>).authorization).toBe('Bearer prv_x');
  });

  it('findById returns null on 404', async () => {
    const { fetchFn } = fakeFetch(() => jsonResponse(404, {}));
    const result = await new AcquirerPaymentGateway(config, fetchFn).findById('nope');
    expect(result).toEqual({ ok: true, value: null });
  });

  it('findByReference encodes the reference and returns the first match', async () => {
    const { fetchFn, calls } = fakeFetch(() => jsonResponse(200, { data: [transactionBody.data] }));
    const result = await new AcquirerPaymentGateway(config, fetchFn).findByReference('PC 1&');
    expect(result.ok && result.value?.id).toBe('tx-1');
    expect(calls[0].url).toBe('https://acquirer.test/v1/transactions?reference=PC%201%26');
  });

  it('findByReference returns null for an empty list', async () => {
    const { fetchFn } = fakeFetch(() => jsonResponse(200, { data: [] }));
    const result = await new AcquirerPaymentGateway(config, fetchFn).findByReference('PC-1');
    expect(result).toEqual({ ok: true, value: null });
  });

  it('acceptance tokens are fetched on every call because Acquirer tokens are single-use', async () => {
    let issued = 0;
    const { fetchFn, calls } = fakeFetch(() => {
      issued += 1;
      return jsonResponse(200, {
        data: {
          presigned_acceptance: {
            acceptance_token: `acc_tok_${issued}`,
            permalink: 'https://w.test/acc.pdf',
          },
          presigned_personal_data_auth: {
            acceptance_token: `per_tok_${issued}`,
            permalink: 'https://w.test/per.pdf',
          },
        },
      });
    });
    const gateway = new AcquirerPaymentGateway(config, fetchFn);

    const first = await gateway.getAcceptanceTokens();
    const second = await gateway.getAcceptanceTokens();

    expect(calls).toHaveLength(2);
    expect(calls[0].url).toBe('https://acquirer.test/v1/merchants/info');
    expect((calls[0].init.headers as Record<string, string>)['x-merchant-public-key']).toBe(
      'pub_x',
    );
    expect(first).toEqual({
      ok: true,
      value: {
        acceptanceToken: 'acc_tok_1',
        acceptancePermalink: 'https://w.test/acc.pdf',
        personalAuthToken: 'per_tok_1',
        personalAuthPermalink: 'https://w.test/per.pdf',
      },
    });
    expect(second.ok && second.value.acceptanceToken).toBe('acc_tok_2');
  });

  it('a failed acceptance token request does not affect the next one', async () => {
    let status = 503;
    const { fetchFn, calls } = fakeFetch(() => jsonResponse(status, merchantInfo));
    const gateway = new AcquirerPaymentGateway(config, fetchFn);
    expect((await gateway.getAcceptanceTokens()).ok).toBe(false);
    status = 200;
    expect((await gateway.getAcceptanceTokens()).ok).toBe(true);
    expect(calls).toHaveLength(2);
  });

  it('declares its provider and display name', () => {
    const { fetchFn } = fakeFetch(() => jsonResponse(200, {}));
    const gateway = new AcquirerPaymentGateway(config, fetchFn);
    expect(gateway.provider).toBe('acquirer');
    expect(gateway.displayName).toBe('la pasarela de pago');
  });

  describe('getClientConfig', () => {
    const pem = '-----BEGIN PUBLIC KEY-----\nabc\n-----END PUBLIC KEY-----';
    const keyBody = { data: { publicKey: pem } };
    const clientConfig = {
      publicKey: 'pub_x',
      apiUrl: 'https://acquirer.test/v1',
      encryptionKey: pem,
    };
    const HOUR_MS = 3_600_000;

    it('getClientConfig returns the public key, the api url and the PEM encryption key', async () => {
      const { fetchFn, calls } = fakeFetch(() => jsonResponse(200, keyBody));
      const gateway = new AcquirerPaymentGateway(config, fetchFn);

      const result = await gateway.getClientConfig();

      expect(result).toEqual({ ok: true, value: clientConfig });
      expect(calls).toHaveLength(1);
      expect(calls[0].url).toBe('https://acquirer.test/v1/tokens/keys/tokenization');
      expect((calls[0].init.headers as Record<string, string>).authorization).toBe('Bearer pub_x');
    });

    it('getClientConfig caches the encryption key for one hour', async () => {
      let clock = 1_000;
      const { fetchFn, calls } = fakeFetch(() => jsonResponse(200, keyBody));
      const gateway = new AcquirerPaymentGateway(config, fetchFn, () => clock);

      await gateway.getClientConfig();
      clock += HOUR_MS - 1;
      const cached = await gateway.getClientConfig();
      expect(calls).toHaveLength(1);
      expect(cached).toEqual({ ok: true, value: clientConfig });

      clock += 1;
      await gateway.getClientConfig();
      expect(calls).toHaveLength(2);
    });

    it('getClientConfig does not cache failures', async () => {
      let status = 503;
      const { fetchFn, calls } = fakeFetch(() => jsonResponse(status, keyBody));
      const gateway = new AcquirerPaymentGateway(config, fetchFn);

      expect((await gateway.getClientConfig()).ok).toBe(false);
      status = 200;
      expect((await gateway.getClientConfig()).ok).toBe(true);
      expect(calls).toHaveLength(2);
    });

    it('getClientConfig rejects an unexpected key shape with gatewayUnavailable', async () => {
      const bodies = [
        { data: {} },
        { data: { publicKey: 42 } },
        { data: { publicKey: 'not a pem' } },
        null,
      ];
      for (const body of bodies) {
        const { fetchFn } = fakeFetch(() => jsonResponse(200, body));
        const gateway = new AcquirerPaymentGateway(config, fetchFn);
        const result = await gateway.getClientConfig();
        expect(result.ok).toBe(false);
        expect(!result.ok && result.error.kind).toBe('GatewayUnavailable');
      }
    });

    it('getClientConfig maps network errors and non-2xx to gatewayUnavailable', async () => {
      const failing = new AcquirerPaymentGateway(config, (() =>
        Promise.reject(new TypeError('boom'))) as typeof fetch);
      const network = await failing.getClientConfig();
      expect(!network.ok && network.error.kind).toBe('GatewayUnavailable');

      for (const status of [401, 404, 422, 503]) {
        const { fetchFn } = fakeFetch(() => jsonResponse(status, {}));
        const result = await new AcquirerPaymentGateway(config, fetchFn).getClientConfig();
        expect(!result.ok && result.error.kind).toBe('GatewayUnavailable');
      }
    });
  });
});
