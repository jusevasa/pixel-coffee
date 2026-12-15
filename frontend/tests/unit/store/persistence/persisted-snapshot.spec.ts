import { filledStore, NOW } from '@tests/support/persistence.fixtures';
import { describe, expect, it } from 'vitest';
import { persistedSnapshot } from '@/store/persistence/persisted-snapshot';

describe('persisted snapshot', () => {
  it('the snapshot holds only the whitelist of the v2 flow', async () => {
    const { store } = await filledStore();
    const snapshot = persistedSnapshot(store.state, NOW);
    expect(Object.keys(snapshot).sort()).toEqual(['checkout', 'payment', 'savedAt', 'version']);
    expect(snapshot.version).toBe(2);
    expect(snapshot.savedAt).toBe(NOW.toISOString());
    expect(Object.keys(snapshot.checkout).sort()).toEqual([
      'acceptedTerms',
      'cardMeta',
      'completed',
      'delivery',
      'quote',
      'quotedFor',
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
    expect(snapshot.checkout.step).toBe('review');
    expect(snapshot.checkout.completed).toEqual({ delivery: true, card: true });
    expect(snapshot.checkout.acceptedTerms).toBe(true);
    expect(snapshot.checkout.quote?.totalInCents).toBe(10500000);
    expect(snapshot.checkout.quotedFor).toBe(store.state.checkout.quotedFor);
    expect(snapshot.payment.idempotencyKey).toBe('id-1');
    expect(snapshot.payment.payAttempted).toBe(false);
  });

  it('the snapshot copies the state instead of sharing it', async () => {
    const { store } = await filledStore();
    const snapshot = persistedSnapshot(store.state, NOW);
    expect(snapshot.checkout.completed).not.toBe(store.state.checkout.completed);
    expect(snapshot.checkout.delivery).not.toBe(store.state.checkout.delivery);
    expect(snapshot.checkout.quote).not.toBe(store.state.checkout.quote);
  });

  it('the snapshot never contains the card number, cvc, expiry or acceptance tokens', async () => {
    const { store } = await filledStore();
    const text = JSON.stringify(persistedSnapshot(store.state, NOW));
    expect(text).not.toContain('4242424242424242');
    expect(text).not.toContain('"123"');
    expect(text).not.toContain('12/29');
    expect(text).not.toContain('acceptanceToken');
    expect(text).not.toMatch(/"(number|cvc|expiry)"/);
  });
});
