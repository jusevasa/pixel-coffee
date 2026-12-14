import { filledStore, NOW } from '@tests/support/persistence.fixtures';
import { describe, expect, it } from 'vitest';
import { persistedSnapshot } from '@/store/persistence/persisted-snapshot';

describe('persisted snapshot', () => {
  it('the snapshot holds only the whitelist', async () => {
    const { store } = await filledStore();
    const snapshot = persistedSnapshot(store.state, NOW);
    expect(Object.keys(snapshot).sort()).toEqual(['checkout', 'payment', 'savedAt', 'version']);
    expect(snapshot.version).toBe(1);
    expect(snapshot.savedAt).toBe(NOW.toISOString());
    expect(Object.keys(snapshot.checkout).sort()).toEqual([
      'cardMeta',
      'delivery',
      'productId',
      'quantity',
      'slug',
      'step',
    ]);
    expect(Object.keys(snapshot.payment).sort()).toEqual([
      'cardToken',
      'idempotencyKey',
      'payAttempted',
      'reference',
      'status',
      'transactionId',
    ]);
    expect(snapshot.checkout.quantity).toBe(2);
    expect(snapshot.payment.idempotencyKey).toBe('k1');
    expect(snapshot.payment.payAttempted).toBe(false);
  });

  it('the snapshot never contains the card number, cvc or expiry', async () => {
    const { store } = await filledStore();
    const text = JSON.stringify(persistedSnapshot(store.state, NOW));
    expect(text).not.toContain('4242424242424242');
    expect(text).not.toContain('"123"');
    expect(text).not.toContain('12/29');
    expect(text).not.toContain('acceptanceToken');
  });
});
