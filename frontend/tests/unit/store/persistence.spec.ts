import {
  anApiError,
  aProduct,
  aStore,
  aTransactionView,
  fakeApi,
  memoryStorage,
  throwingStorage,
} from '@tests/support/factories';
import { describe, expect, it, vi } from 'vitest';
import { NetworkError } from '@/services/api';
import {
  createPersistencePlugin,
  FLOW_TTL_MS,
  persistedSnapshot,
  readPersisted,
  STORAGE_KEY,
} from '@/store/persistence';

const NOW = new Date('2026-12-14T12:00:00Z');

const delivery = {
  fullName: 'Ana Pérez',
  email: 'ana@example.com',
  phone: '3001234567',
  cityCode: 'BOG',
  addressLine: 'Calle 1 # 2-3',
  addressDetail: '',
  acceptedTerms: true,
};

async function filledStore(storage: Storage | null = null) {
  const ctx = aStore({ storage });
  const { store } = ctx;
  store.commit('catalog/UPSERT_PRODUCT', aProduct());
  await store.dispatch('checkout/selectProduct', aProduct());
  await store.dispatch('checkout/updateDelivery', delivery);
  await store.dispatch('checkout/setQuantity', 2);
  store.commit('checkout/SET_STEP', 'summary');
  store.commit('checkout/SET_CARD_META', { brand: 'VISA', last4: '4242', installments: 3 });
  store.commit('payment/SET_CARD_TOKEN', 'tok_1');
  store.commit('payment/SET_IDEMPOTENCY_KEY', 'k1');
  store.commit('payment/SET_ACCEPTANCE', {
    acceptanceToken: 'acceptanceToken-secret',
    acceptancePermalink: 'x',
    personalAuthToken: 'p',
    personalAuthPermalink: 'y',
  });
  await store.dispatch('checkout/card/update', {
    number: '4242424242424242',
    cvc: '123',
    expiry: '12/29',
  });
  return ctx;
}

function rawAt(savedAt: Date, patch: Record<string, unknown> = {}): string {
  return JSON.stringify({
    version: 1,
    savedAt: savedAt.toISOString(),
    checkout: {
      productId: 'p1',
      slug: 'aurora',
      quantity: 2,
      step: 'summary',
      delivery,
      cardMeta: { brand: 'VISA', last4: '4242', installments: 3 },
    },
    payment: {
      cardToken: 'tok_1',
      idempotencyKey: 'k1',
      transactionId: null,
      reference: null,
      status: null,
    },
    ...patch,
  });
}

describe('persistence', () => {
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
      productId: 'p1',
      quantity: 2,
      customer: { phone: '3001234567' },
      payment: { cardToken: 'tok_1', installments: 3, acceptanceToken: 'acc' },
    });
    expect(second.store.state.checkout.step).toBe('result');
    expect(second.store.state.payment.payAttempted).toBe(false);
    expect(second.store.state.payment.transactionId).toBe('t1');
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

  it('the plugin writes on every mutation except the card submodule', async () => {
    const storage = memoryStorage();
    const setItem = vi.spyOn(storage, 'setItem');
    const { store } = aStore({ storage });
    await store.dispatch('checkout/card/update', { number: '4242424242424242' });
    expect(setItem).not.toHaveBeenCalled();
    store.commit('checkout/SET_QUANTITY', 3);
    expect(setItem).toHaveBeenCalledTimes(1);
    const written = String(storage.getItem(STORAGE_KEY));
    expect(JSON.parse(written).checkout.quantity).toBe(3);
    expect(written).not.toContain('4242424242424242');
  });

  it('the plugin does nothing without storage', () => {
    const { store } = aStore({ storage: null });
    expect(() => store.commit('checkout/SET_QUANTITY', 2)).not.toThrow();
    const plugin = createPersistencePlugin(null, () => NOW);
    expect(() => plugin(store)).not.toThrow();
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
