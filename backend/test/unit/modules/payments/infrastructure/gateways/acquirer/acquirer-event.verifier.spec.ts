import { AppConfig } from '@/config/app-config';
import { AcquirerEventVerifier } from '@/modules/payments/infrastructure/gateways/acquirer/acquirer-event.verifier';
import { AcquirerEventBody } from '@/modules/payments/infrastructure/gateways/acquirer/acquirer-event-body';
import { eventChecksum } from '@/modules/payments/infrastructure/gateways/acquirer/acquirer-signatures';

const SECRET = 'test_events_secret_vector';
const VECTOR_CHECKSUM = '45ce2563f15235e175788f0c55925770e594e40499ffac0cbbb2d19e4bc19583';

const config = { acquirer: { eventsSecret: SECRET } } as AppConfig;

function body(overrides: Partial<AcquirerEventBody> = {}): AcquirerEventBody {
  return {
    event: 'transaction.updated',
    data: {
      transaction: {
        id: '1234-1610641025-49201',
        reference: 'PC-000001-3F9A1C',
        status: 'APPROVED',
        status_message: null,
        amount_in_cents: 4490000,
      },
    },
    signature: {
      properties: ['transaction.id', 'transaction.status', 'transaction.amount_in_cents'],
      checksum: VECTOR_CHECKSUM,
    },
    timestamp: 1530291411,
    ...overrides,
  };
}

describe('AcquirerEventVerifier', () => {
  const verifier = new AcquirerEventVerifier(config);

  it('declares acquirer as its provider', () => {
    expect(verifier.provider).toBe('acquirer');
  });

  it('accepts a valid event and builds the payment event', () => {
    expect(verifier.verify(body(), undefined)).toEqual({
      ok: true,
      value: {
        reference: 'PC-000001-3F9A1C',
        gatewayTransactionId: '1234-1610641025-49201',
        status: 'APPROVED',
        statusMessage: null,
      },
    });
  });

  it('accepts an uppercase checksum', () => {
    const result = verifier.verify(body(), VECTOR_CHECKSUM.toUpperCase());
    expect(result.ok).toBe(true);
  });

  it('verifier_uses_properties_in_given_order', () => {
    const reversed = body();
    reversed.signature.properties = [...reversed.signature.properties].reverse();
    const reversedChecksum = eventChecksum(reversed, SECRET);
    expect(reversedChecksum).not.toBe(VECTOR_CHECKSUM);
    expect(
      verifier.verify(
        { ...reversed, signature: { ...reversed.signature, checksum: reversedChecksum } },
        undefined,
      ).ok,
    ).toBe(true);
    const stale = verifier.verify(reversed, undefined);
    expect(stale.ok).toBe(false);
    if (!stale.ok) expect(stale.error.kind).toBe('Unauthorized');
  });

  it('verifier ignores other event types', () => {
    expect(verifier.verify(body({ event: 'nequi_token.updated' }), undefined)).toEqual({
      ok: true,
      value: null,
    });
  });

  it('verifier prefers the X-Event-Checksum header', () => {
    const wrongBody = body({
      signature: { properties: body().signature.properties, checksum: 'bad' },
    });
    expect(verifier.verify(wrongBody, VECTOR_CHECKSUM).ok).toBe(true);
    const wrongHeader = verifier.verify(body(), 'deadbeef');
    expect(wrongHeader.ok).toBe(false);
  });

  it('rejects a correctly signed event with an unknown status', () => {
    const unknown = body();
    (unknown.data.transaction as Record<string, unknown>).status = 'WEIRD';
    unknown.signature.checksum = eventChecksum(unknown, SECRET);
    expect(verifier.verify(unknown, undefined)).toEqual({
      ok: false,
      error: expect.objectContaining({ kind: 'Unauthorized' }),
    });
  });

  it('rejects a tampered status', () => {
    const tampered = body();
    (tampered.data.transaction as Record<string, unknown>).status = 'DECLINED';
    const result = verifier.verify(tampered, undefined);
    expect(result.ok).toBe(false);
  });

  it.each([
    null,
    'text',
    42,
    [],
    {},
    { event: 'transaction.updated' },
    { event: 'transaction.updated', data: {}, signature: {}, timestamp: 1 },
  ])('rejects a body without the event shape: %j', (input) => {
    const result = verifier.verify(input, undefined);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.kind).toBe('Unauthorized');
  });

  it.each([
    [
      'an object that cannot become a string',
      {
        event: 'transaction.updated',
        data: { transaction: { toString: 1 } },
        signature: { properties: ['transaction'], checksum: 'x' },
        timestamp: 1,
      },
    ],
    [
      'a __proto__ path',
      {
        ...body(),
        signature: {
          properties: ['transaction.id', 'transaction.status', '__proto__.x'],
          checksum: 'x',
        },
      },
    ],
    [
      'a missing property',
      {
        ...body(),
        signature: {
          properties: ['transaction.id', 'transaction.status', 'transaction.nope'],
          checksum: 'x',
        },
      },
    ],
    [
      'an array value',
      {
        event: 'transaction.updated',
        data: { transaction: { id: ['a'], status: 'APPROVED' } },
        signature: { properties: ['transaction.id', 'transaction.status'], checksum: 'x' },
        timestamp: 1,
      },
    ],
  ])('returns Unauthorized without throwing for %s', (_name, input) => {
    const result = verifier.verify(input, undefined);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.kind).toBe('Unauthorized');
  });

  it('rejects a valid checksum when properties omit transaction.status', () => {
    const partial = body();
    partial.signature.properties = ['transaction.id', 'transaction.amount_in_cents'];
    partial.signature.checksum = eventChecksum(partial, SECRET);
    const result = verifier.verify(partial, undefined);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.kind).toBe('Unauthorized');
  });
});
