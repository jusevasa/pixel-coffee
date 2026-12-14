import { memoryStorage } from '@tests/support/factories/storage.fakes';
import { aStore } from '@tests/support/factories/store.factory';
import { aTransactionView } from '@tests/support/factories/transaction-view.factory';
import { delivery, NOW, rawAt } from '@tests/support/persistence.fixtures';
import { describe, expect, it, vi } from 'vitest';
import { STORAGE_KEY } from '@/store/persistence/persistence.constants';
import { readPersisted } from '@/store/persistence/read-persisted';

describe('read persisted', () => {
  it('readPersisted rejects every invalid field shape', () => {
    const base = JSON.parse(rawAt(NOW));
    const checkoutPatches: Record<string, unknown>[] = [
      { quantity: 'dos' },
      { quantity: 0 },
      { quantity: 6 },
      { quantity: 1.5 },
      { step: 'otro' },
      { productId: 3 },
      { slug: 3 },
      { delivery: null },
      { delivery: { ...delivery, acceptedTerms: 'si' } },
      { delivery: { ...delivery, email: 4 } },
      { cardMeta: { brand: 'AMEX', last4: '4242', installments: 1 } },
      { cardMeta: { brand: 'VISA', last4: '42', installments: 1 } },
      { cardMeta: { brand: 'VISA', last4: '4242', installments: 0 } },
      { cardMeta: { brand: 'VISA', last4: '4242', installments: 37 } },
      { cardMeta: 'x' },
      { cardMeta: undefined },
    ];
    for (const patch of checkoutPatches) {
      const raw = JSON.stringify({ ...base, checkout: { ...base.checkout, ...patch } });
      expect(readPersisted(raw, NOW), JSON.stringify(patch)).toBeNull();
    }
    const paymentPatches: Record<string, unknown>[] = [
      { status: 'RARO' },
      { status: 5 },
      { cardToken: 5 },
      { idempotencyKey: 5 },
      { transactionId: 5 },
      { reference: 5 },
      { payAttempted: 'si' },
      { payAttempted: 1 },
      { payAttempted: null },
    ];
    for (const patch of paymentPatches) {
      const raw = JSON.stringify({ ...base, payment: { ...base.payment, ...patch } });
      expect(readPersisted(raw, NOW), JSON.stringify(patch)).toBeNull();
    }
  });

  it('an old snapshot without payAttempted still restores', () => {
    const raw = rawAt(NOW);
    expect(Object.keys(JSON.parse(raw).payment)).not.toContain('payAttempted');
    expect(readPersisted(raw, NOW)?.payment.payAttempted).toBe(false);
    const { store } = aStore({ storage: memoryStorage({ [STORAGE_KEY]: raw }) });
    expect(store.state.checkout.productId).toBe('p1');
    expect(store.state.checkout.step).toBe('summary');
    expect(store.state.payment.cardToken).toBe('tok_1');
    expect(store.state.payment.idempotencyKey).toBe('k1');
    expect(store.state.payment.payAttempted).toBe(false);
  });

  it('readPersisted accepts a null card meta and a final status', () => {
    const base = JSON.parse(rawAt(NOW));
    const raw = JSON.stringify({
      ...base,
      checkout: { ...base.checkout, cardMeta: null, step: 'result' },
      payment: { ...base.payment, transactionId: 't1', reference: 'R', status: 'APPROVED' },
    });
    const restored = readPersisted(raw, NOW);
    expect(restored?.checkout.cardMeta).toBeNull();
    expect(restored?.payment.status).toBe('APPROVED');
  });

  it('restore ignores extra keys and never overwrites live module state', async () => {
    const base = JSON.parse(rawAt(NOW));
    const raw = JSON.stringify({
      ...base,
      checkout: {
        ...base.checkout,
        card: null,
        quote: { totalInCents: 1 },
        delivery: { ...delivery, extra: 'x' },
      },
      payment: { ...base.payment, busy: 'paying', polling: 'polling', acceptance: { a: 1 } },
    });
    const restored = readPersisted(raw, NOW);
    expect(Object.keys(restored?.checkout ?? {}).sort()).toEqual([
      'cardMeta',
      'delivery',
      'productId',
      'quantity',
      'slug',
      'step',
    ]);
    expect(Object.keys(restored?.payment ?? {}).sort()).toEqual([
      'cardToken',
      'idempotencyKey',
      'payAttempted',
      'reference',
      'status',
      'transactionId',
    ]);
    expect(restored?.checkout.delivery).toEqual(delivery);
    const { store, deps } = aStore({ storage: memoryStorage({ [STORAGE_KEY]: raw }) });
    expect(store.state.checkout.card.number).toBe('');
    expect(store.state.checkout.quote).toBeNull();
    expect(store.state.payment.busy).toBeNull();
    expect(store.state.payment.polling).toBe('idle');
    expect(store.state.payment.acceptance).toBeNull();
    await store.dispatch('checkout/restoreFlow', 'aurora');
    vi.mocked(deps.api.createTransaction).mockResolvedValue(aTransactionView());
    expect(await store.dispatch('payment/pay')).toBe('t1');
  });
});
