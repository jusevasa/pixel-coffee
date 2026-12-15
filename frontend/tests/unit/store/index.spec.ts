import { fakeApi } from '@tests/support/factories/api.fake';
import { anApiError } from '@tests/support/factories/api-error.factory';
import { aProduct } from '@tests/support/factories/product.factory';
import { memoryStorage, throwingStorage } from '@tests/support/factories/storage.fakes';
import { aStore } from '@tests/support/factories/store.factory';
import { aTransactionView } from '@tests/support/factories/transaction-view.factory';
import {
  cartRaw,
  delivery,
  filledStore,
  NOW,
  rawAt,
  rawV1At,
  rawWithPayment,
  storedQuote,
} from '@tests/support/persistence.fixtures';
import { describe, expect, it, vi } from 'vitest';
import { NetworkError } from '@/services/api/network.error';
import { CART_STORAGE_KEY } from '@/store/persistence/cart-persistence';
import { FLOW_TTL_MS, STORAGE_KEY } from '@/store/persistence/persistence.constants';
import { readPersisted } from '@/store/persistence/read-persisted';
import { payGuard } from '@/store/resume/pay-guard';
import { resumeTarget } from '@/store/resume/resume-target';

describe('app store restore', () => {
  it('restore within 30 minutes brings back the step, the card summary and the quote', () => {
    const storage = memoryStorage({
      [STORAGE_KEY]: rawAt(new Date(NOW.getTime() - FLOW_TTL_MS)),
      [CART_STORAGE_KEY]: cartRaw(),
    });
    const { store } = aStore({ storage });
    const { checkout, payment } = store.state;
    expect(checkout.step).toBe('review');
    expect(checkout.completed).toEqual({ delivery: true, card: true });
    expect(checkout.delivery).toEqual(delivery);
    expect(checkout.acceptedTerms).toBe(true);
    expect(checkout.cardMeta?.last4).toBe('4242');
    expect(checkout.quote).toEqual(storedQuote);
    expect(checkout.card.number).toBe('');
    expect(payment.cardToken).toBe('tok_1');
    expect(payment.idempotencyKey).toBe('k1');
    expect(payment.acceptance).toBeNull();
    expect(payment.polling).toBe('idle');
    expect(store.getters['checkout/quoteFresh']).toBe(true);
    expect(store.getters['checkout/canOpen']('review')).toBe(true);
  });

  it('a v2 round trip keeps the step, the completed steps, the card meta and the quote without secrets', async () => {
    const storage = memoryStorage();
    const first = await filledStore(storage);
    const written = String(storage.getItem(STORAGE_KEY));
    expect(written).not.toContain('4242424242424242');
    expect(written).not.toMatch(/"(number|cvc|expiry)"/);
    const second = aStore({ storage });
    const before = first.store.state.checkout;
    const after = second.store.state.checkout;
    expect(after.step).toBe('review');
    expect(after.completed).toEqual(before.completed);
    expect(after.cardMeta).toEqual(before.cardMeta);
    expect(after.quote).toEqual(before.quote);
    expect(after.quotedFor).toBe(before.quotedFor);
    expect(second.store.state.cart.items).toEqual([{ productId: 'p1', quantity: 2 }]);
    expect(second.store.getters['checkout/quoteFresh']).toBe(true);
    expect(second.store.state.payment.cardToken).toBe('tok_1');
    expect(second.store.state.payment.idempotencyKey).toBe('id-1');
    expect(second.store.state.checkout.card.number).toBe('');
  });

  it('restore after 30 minutes discards everything', () => {
    const storage = memoryStorage({
      [STORAGE_KEY]: rawAt(new Date(NOW.getTime() - FLOW_TTL_MS - 1000)),
    });
    const { store } = aStore({ storage });
    expect(store.state.checkout.step).toBe('delivery');
    expect(store.state.checkout.completed).toEqual({ delivery: false, card: false });
    expect(store.state.checkout.delivery.email).toBe('');
    expect(store.state.checkout.quote).toBeNull();
    expect(store.state.payment.cardToken).toBeNull();
  });

  describe('an expired flow', () => {
    it('with an unanswered attempt keeps only what resolves it and replays the same fingerprint with the same key', async () => {
      const storage = memoryStorage({
        [STORAGE_KEY]: rawWithPayment({ payAttempted: true }),
        [CART_STORAGE_KEY]: cartRaw(),
      });
      const { store } = aStore({ storage, api: fakeApi({ createTransaction: vi.fn() }) });
      const { checkout, payment } = store.state;
      expect(payment.payAttempted).toBe(true);
      expect(payment.idempotencyKey).toBe('k1');
      expect(payment.cardToken).toBe('tok_1');
      expect(checkout.cardMeta).toEqual({ brand: 'VISA', last4: '4242', installments: 3 });
      expect(checkout.delivery).toEqual(delivery);
      expect(checkout.step).toBe('delivery');
      expect(checkout.completed).toEqual({ delivery: false, card: false });
      expect(checkout.acceptedTerms).toBe(false);
      expect(checkout.quote).toBeNull();
      expect(checkout.quotedFor).toBeNull();
      expect(payment.transactionId).toBeNull();
      expect(resumeTarget(store.state)).toEqual({ name: 'pay' });
      expect(payGuard(store.state, false)).toBeNull();

      const replay = async (raw: string) => {
        const createTransaction = vi.fn().mockResolvedValue(aTransactionView());
        const ctx = aStore({
          storage: memoryStorage({ [STORAGE_KEY]: raw, [CART_STORAGE_KEY]: cartRaw() }),
          api: fakeApi({ createTransaction }),
        });
        expect(await ctx.store.dispatch('payment/replayUntilSettled')).toBe('t1');
        return createTransaction.mock.calls[0];
      };
      const [expiredInput, expiredKey] = await replay(rawWithPayment({ payAttempted: true }));
      const [freshInput, freshKey] = await replay(rawWithPayment({ payAttempted: true }, NOW));
      expect(expiredKey).toBe('k1');
      expect(freshKey).toBe('k1');
      expect(expiredInput).toEqual(freshInput);
    });

    it('with an order still in progress keeps only that order and lands on it', () => {
      for (const status of ['PENDING', null]) {
        const storage = memoryStorage({
          [STORAGE_KEY]: rawWithPayment({ transactionId: 't1', reference: 'PC-1', status }),
        });
        const { store } = aStore({ storage });
        const { checkout, payment } = store.state;
        expect(payment.transactionId, String(status)).toBe('t1');
        expect(payment.status).toBe(status);
        expect(payment.reference).toBeNull();
        expect(payment.cardToken).toBeNull();
        expect(payment.idempotencyKey).toBeNull();
        expect(payment.payAttempted).toBe(false);
        expect(checkout.delivery.email).toBe('');
        expect(checkout.cardMeta).toBeNull();
        expect(checkout.step).toBe('delivery');
        const order = { name: 'order', params: { id: 't1' } };
        expect(resumeTarget(store.state)).toEqual(order);
        expect(payGuard(store.state, true)).toEqual(order);
      }
    });

    it('with neither an attempt nor an order in progress restores nothing', () => {
      for (const payment of [{}, { transactionId: 't1', status: 'APPROVED' }]) {
        const storage = memoryStorage({ [STORAGE_KEY]: rawWithPayment(payment) });
        const { store } = aStore({ storage });
        expect(store.state.payment.transactionId, JSON.stringify(payment)).toBeNull();
        expect(store.state.payment.status).toBeNull();
        expect(store.state.payment.cardToken).toBeNull();
        expect(store.state.payment.idempotencyKey).toBeNull();
        expect(store.state.checkout.delivery.email).toBe('');
        expect(store.state.checkout.cardMeta).toBeNull();
        expect(resumeTarget(store.state)).toBeNull();
      }
    });
  });

  it('persistence ignores storage errors and corrupt or outdated data', async () => {
    expect(() => aStore({ storage: throwingStorage() })).not.toThrow();
    const { store } = await filledStore(throwingStorage());
    expect(() => store.commit('checkout/SET_STEP', 'card')).not.toThrow();
    const bad = [
      '{no json',
      JSON.stringify({ version: 0 }),
      JSON.stringify(null),
      JSON.stringify([]),
      rawV1At(NOW),
      rawAt(NOW, { savedAt: 'ayer' }),
      rawAt(NOW, { savedAt: 5 }),
      rawAt(NOW, { checkout: null }),
      rawAt(NOW, { payment: 'x' }),
    ];
    for (const raw of bad) {
      expect(readPersisted(raw, NOW)).toBeNull();
      const fresh = aStore({ storage: memoryStorage({ [STORAGE_KEY]: raw }) });
      expect(fresh.store.state.checkout.step).toBe('delivery');
      expect(fresh.store.state.payment.cardToken).toBeNull();
    }
    expect(readPersisted(null, NOW)).toBeNull();
  });

  it('restores payAttempted', () => {
    const base = JSON.parse(rawAt(NOW));
    const raw = JSON.stringify({ ...base, payment: { ...base.payment, payAttempted: true } });
    const { store } = aStore({ storage: memoryStorage({ [STORAGE_KEY]: raw }) });
    expect(store.state.payment.payAttempted).toBe(true);
  });

  it('a reload during Procesando replays the payment with the stored key and the restored cart, without quoting', async () => {
    const storage = memoryStorage();
    const first = await filledStore(storage);
    vi.mocked(first.deps.api.createTransaction).mockReturnValue(new Promise(() => undefined));
    void first.store.dispatch('payment/pay');
    await vi.waitFor(() => expect(first.deps.api.createTransaction).toHaveBeenCalledTimes(1));
    const stored = JSON.parse(String(storage.getItem(STORAGE_KEY)));
    expect(stored.payment.payAttempted).toBe(true);
    expect(stored.checkout.step).toBe('review');

    const quote = vi.fn().mockRejectedValue(anApiError(409, 'OUT_OF_STOCK'));
    const createTransaction = vi.fn().mockResolvedValue(aTransactionView());
    const second = aStore({ storage, api: fakeApi({ quote, createTransaction }) });
    second.store.commit('catalog/UPSERT_PRODUCT', aProduct({ stock: 0 }));
    expect(await second.store.dispatch('payment/replayUntilSettled')).toBe('t1');
    expect(quote).not.toHaveBeenCalled();
    expect(createTransaction).toHaveBeenCalledTimes(1);
    const [input, key] = createTransaction.mock.calls[0];
    expect(key).toBe('id-1');
    expect(input).toMatchObject({
      items: [{ productId: 'p1', quantity: 2 }],
      customer: { phone: '3001234567' },
      payment: { cardToken: 'tok_1', installments: 3, acceptanceToken: 'acc' },
    });
    expect(second.store.state.payment.payAttempted).toBe(false);
    expect(second.store.state.payment.transactionId).toBe('t1');
  });

  it('a stored review survives a reload, quotes again and pays with the same key and fresh acceptance tokens', async () => {
    const storage = memoryStorage();
    await filledStore(storage);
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
    second.store.commit('catalog/SET_PRODUCTS', [aProduct()]);
    expect(second.store.state.payment.acceptance).toBeNull();
    expect(await second.store.dispatch('checkout/enterReview')).toBe(true);
    expect(api.quote).toHaveBeenCalledTimes(1);
    expect(await second.store.dispatch('payment/pay')).toBeNull();
    expect(await second.store.dispatch('payment/pay')).toBe('t1');
    const [firstCall, secondCall] = createTransaction.mock.calls;
    expect(firstCall[1]).toBe('id-1');
    expect(secondCall[1]).toBe('id-1');
    expect(firstCall[0].payment.acceptanceToken).toBe('acc_1');
    expect(secondCall[0].payment.acceptanceToken).toBe('acc_2');
    expect(secondCall[0].payment.personalAuthToken).toBe('per_2');
    expect(secondCall[0].customer.phone).toBe('3001234567');
    expect(second.store.state.checkout.card.number).toBe('');
  });
});
