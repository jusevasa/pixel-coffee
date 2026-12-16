import { AcquirerEventBody } from '@/modules/payments/infrastructure/gateways/acquirer/acquirer-event-body';
import {
  eventChecksum,
  signIntegrity,
} from '@/modules/payments/infrastructure/gateways/acquirer/acquirer-signatures';

function vectorBody(overrides: Partial<AcquirerEventBody> = {}): AcquirerEventBody {
  return {
    event: 'transaction.updated',
    data: {
      transaction: { id: '1234-1610641025-49201', status: 'APPROVED', amount_in_cents: 4490000 },
    },
    signature: {
      properties: ['transaction.id', 'transaction.status', 'transaction.amount_in_cents'],
      checksum: '',
    },
    timestamp: 1530291411,
    ...overrides,
  };
}

describe('acquirer signatures', () => {
  it('signIntegrity matches the official vector', () => {
    expect(
      signIntegrity(
        { reference: 'sk8-438k4-xmxm392-sn2m', amountInCents: 2490000, currency: 'COP' },
        'prod_integrity_Z5mMke9x0k8gpErbDqwrJXMqsI6SFli6',
      ),
    ).toBe('37c8407747e595535433ef8f6a811d853cd943046624a0ec04662b17bbf33bf5');
  });

  it('eventChecksum matches the local vector', () => {
    expect(eventChecksum(vectorBody(), 'test_events_secret_vector')).toBe(
      '45ce2563f15235e175788f0c55925770e594e40499ffac0cbbb2d19e4bc19583',
    );
  });
});
