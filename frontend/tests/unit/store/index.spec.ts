import { fakeApi } from '@tests/support/factories/api.fake';
import { anApiError } from '@tests/support/factories/api-error.factory';
import { aProduct } from '@tests/support/factories/product.factory';
import { memoryStorage, throwingStorage } from '@tests/support/factories/storage.fakes';
import { aStore } from '@tests/support/factories/store.factory';
import { aTransactionView } from '@tests/support/factories/transaction-view.factory';
import { delivery, filledStore, NOW, rawAt } from '@tests/support/persistence.fixtures';
import { describe, expect, it, vi } from 'vitest';
import { NetworkError } from '@/services/api/network.error';
import { FLOW_TTL_MS, STORAGE_KEY } from '@/store/persistence/persistence.constants';
import { readPersisted } from '@/store/persistence/read-persisted';

describe('app store restore', () => {
  it('restore within 30 minutes brings back the flow', async () => {
    const storage = memoryStorage({
      [STORAGE_KEY]: rawAt(new Date(NOW.getTime() - FLOW_TTL_MS)),
    });
    const { store } = aStore({ storage });
    expect(store.state.checkout.productId).toBe('p1');
    expect(store.state.checkout.slug).toBe('aurora');
    expect(store.state.checkout.quantity).toBe(2);
    expect(store.state.checkout.step).toBe('summary');
    expect(store.state.checkout.delivery).toEqual(delivery);
    expect(store.state.checkout.cardMeta?.last4).toBe('4242');
    expect(store.state.checkout.quote).toBeNull();
    expect(store.state.checkout.card.number).toBe('');
    expect(store.state.payment.cardToken).toBe('tok_1');
    expect(store.state.payment.idempotencyKey).toBe('k1');
    expect(store.state.payment.acceptance).toBeNull();
    expect(store.state.payment.polling).toBe('idle');
  });

  it('restore after 30 minutes discards everything', () => {
    const storage = memoryStorage({
      [STORAGE_KEY]: rawAt(new Date(NOW.getTime() - FLOW_TTL_MS - 1000)),
    });
    const { store } = aStore({ storage });
    expect(store.state.checkout.productId).toBeNull();
    expect(store.state.checkout.step).toBe('product');
    expect(store.state.checkout.delivery.email).toBe('');
    expect(store.state.payment.cardToken).toBeNull();
  });

  it('persistence ignores storage errors and corrupt or outdated data', async () => {
    expect(() => aStore({ storage: throwingStorage() })).not.toThrow();
    const { store } = await filledStore(throwingStorage());
    expect(() => store.commit('checkout/SET_QUANTITY', 3)).not.toThrow();
    const bad = [
      '{no json',
      JSON.stringify({ version: 0 }),
      JSON.stringify(null),
      JSON.stringify([]),
      rawAt(NOW, { savedAt: 'ayer' }),
      rawAt(NOW, { savedAt: 5 }),
      rawAt(NOW, { checkout: null }),
      rawAt(NOW, { payment: 'x' }),
    ];
    for (const raw of bad) {
      expect(readPersisted(raw, NOW)).toBeNull();
      const fresh = aStore({ storage: memoryStorage({ [STORAGE_KEY]: raw }) });
      expect(fresh.store.state.checkout.productId).toBeNull();
    }
    expect(readPersisted(null, NOW)).toBeNull();
  });

  it('restores payAttempted from a newer snapshot', () => {
    const base = JSON.parse(rawAt(NOW));
    const raw = JSON.stringify({ ...base, payment: { ...base.payment, payAttempted: true } });
    const { store } = aStore({ storage: memoryStorage({ [STORAGE_KEY]: raw }) });
    expect(store.state.payment.payAttempted).toBe(true);
  });

  it('a reload during Procesando replays the payment with the stored key without quoting', async () => {
    const storage = memoryStorage();
    const first = await filledStore(storage);
    await first.store.dispatch('checkout/goToSummary');
    first.store.commit('payment/SET_IDEMPOTENCY_KEY', 'k1');
    vi.mocked(first.deps.api.createTransaction).mockReturnValue(new Promise(() => undefined));
    void first.store.dispatch('payment/pay');
    await vi.waitFor(() => expect(first.deps.api.createTransaction).toHaveBeenCalledTimes(1));
    const stored = JSON.parse(String(storage.getItem(STORAGE_KEY)));
    expect(stored.payment.payAttempted).toBe(true);
    expect(stored.checkout.step).toBe('summary');

    const quote = vi.fn().mockRejectedValue(anApiError(409, 'OUT_OF_STOCK'));
    const createTransaction = vi.fn().mockResolvedValue(aTransactionView());
    const second = aStore({ storage, api: fakeApi({ quote, createTransaction }) });
    second.store.commit('catalog/UPSERT_PRODUCT', aProduct({ stock: 0 }));
    expect(await second.store.dispatch('checkout/restoreFlow', 'aurora')).toBe('t1');
    expect(quote).not.toHaveBeenCalled();
    expect(createTransaction).toHaveBeenCalledTimes(1);
    const [input, key] = createTransaction.mock.calls[0];
    expect(key).toBe('k1');
    expect(input).toMatchObject({
      items: [{ productId: 'p1', quantity: 2 }],
      customer: { phone: '3001234567' },
      payment: { cardToken: 'tok_1', installments: 3, acceptanceToken: 'acc' },
    });
    expect(second.store.state.checkout.step).toBe('result');
    expect(second.store.state.payment.payAttempted).toBe(false);
    expect(second.store.state.payment.transactionId).toBe('t1');
  });

  it('a stored flow survives a reload, pays with the same key and fresh acceptance tokens', async () => {
    const storage = memoryStorage();
    const first = await filledStore(storage);
    await first.store.dispatch('checkout/goToSummary');
    expect(first.store.state.checkout.step).toBe('summary');
    first.store.commit('payment/SET_IDEMPOTENCY_KEY', 'k1');
    const tokens = (n: number) => ({
      acceptanceToken: `acc_${n}`,
      acceptancePermalink: 'x',
      personalAuthToken: `per_${n}`,
      personalAuthPermalink: 'y',
    });
    const getAcceptanceTokens = vi
      .fn()
      .mockResolvedValueOnce(tokens(1))
      .mockResolvedValueOnce(tokens(2));
    const createTransaction = vi
      .fn()
      .mockRejectedValueOnce(new NetworkError())
      .mockResolvedValueOnce(aTransactionView());
    const api = fakeApi({ getAcceptanceTokens, createTransaction });
    const second = aStore({ storage, api });
    expect(second.store.state.payment.acceptance).toBeNull();
    expect(second.store.state.checkout.quote).toBeNull();
    await second.store.dispatch('checkout/restoreFlow', 'aurora');
    expect(second.store.state.checkout.step).toBe('summary');
    expect(await second.store.dispatch('payment/pay')).toBeNull();
    expect(await second.store.dispatch('payment/pay')).toBe('t1');
    const [firstCall, secondCall] = createTransaction.mock.calls;
    expect(firstCall[1]).toBe('k1');
    expect(secondCall[1]).toBe('k1');
    expect(firstCall[0].payment.acceptanceToken).toBe('acc_1');
    expect(secondCall[0].payment.acceptanceToken).toBe('acc_2');
    expect(secondCall[0].payment.personalAuthToken).toBe('per_2');
    expect(secondCall[0].customer.phone).toBe('3001234567');
    expect(second.store.state.checkout.card.number).toBe('');
  });
});
