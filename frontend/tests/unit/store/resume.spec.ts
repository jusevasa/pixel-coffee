import { anApiError, aProduct, aStore, aTransactionView, fakeApi } from '@tests/support/factories';
import { describe, expect, it, vi } from 'vitest';
import { NetworkError } from '@/services/api';
import { bootTarget, resumeTarget } from '@/store/resume';

function seeded(overrides = {}) {
  const ctx = aStore(overrides);
  const { store } = ctx;
  store.commit('catalog/UPSERT_PRODUCT', aProduct());
  store.commit('checkout/SET_PRODUCT', { id: 'p1', slug: 'aurora' });
  return ctx;
}

describe('resumeTarget', () => {
  it('resumeTarget goes to the order when there is a transaction id', () => {
    const { store } = seeded();
    store.commit('payment/SET_TRANSACTION_ID', 't1');
    expect(resumeTarget(store.state)).toEqual({ name: 'order', params: { id: 't1' } });
  });

  it('resumeTarget goes back to the product step when the flow is half done', () => {
    const { store } = seeded();
    store.commit('checkout/SET_STEP', 'details');
    expect(resumeTarget(store.state)).toEqual({ name: 'product', params: { slug: 'aurora' } });
    store.commit('checkout/SET_STEP', 'summary');
    expect(resumeTarget(store.state)).toEqual({ name: 'product', params: { slug: 'aurora' } });
  });

  it('resumeTarget is null on a fresh state', () => {
    const { store } = aStore();
    expect(resumeTarget(store.state)).toBeNull();
    const { store: other } = seeded();
    expect(resumeTarget(other.state)).toBeNull();
  });

  it('resumeTarget goes to a pending order', () => {
    const { store } = seeded();
    store.commit('payment/SET_TRANSACTION_ID', 't1');
    store.commit('payment/SET_STATUS', 'PENDING');
    expect(resumeTarget(store.state)).toEqual({ name: 'order', params: { id: 't1' } });
  });

  it('resumeTarget ignores final statuses', () => {
    const { store } = seeded();
    store.commit('payment/SET_TRANSACTION_ID', 't1');
    for (const status of ['APPROVED', 'DECLINED', 'VOIDED', 'ERROR', 'EXPIRED'] as const) {
      store.commit('payment/SET_STATUS', status);
      store.commit('checkout/SET_STEP', 'result');
      expect(resumeTarget(store.state), status).toBeNull();
      store.commit('checkout/SET_STEP', 'summary');
      expect(resumeTarget(store.state), status).toEqual({
        name: 'product',
        params: { slug: 'aurora' },
      });
    }
  });
});

describe('bootTarget', () => {
  it('main resume applies only from /', () => {
    const { store } = seeded();
    store.commit('payment/SET_TRANSACTION_ID', 't1');
    expect(bootTarget(store.state, 'collection')).toEqual({ name: 'order', params: { id: 't1' } });
    for (const name of ['product', 'order', 'not-found', undefined, null]) {
      expect(bootTarget(store.state, name), String(name)).toBeNull();
    }
  });

  it('bootTarget is null from / when there is nothing to resume', () => {
    const { store } = aStore();
    expect(bootTarget(store.state, 'collection')).toBeNull();
  });
});

describe('restoreFlow', () => {
  it('restoreFlow refetches the quote for a restored summary', async () => {
    const { store, deps } = seeded();
    store.commit('checkout/SET_STEP', 'summary');
    store.commit('payment/SET_CARD_TOKEN', 'tok_1');
    store.commit('payment/SET_IDEMPOTENCY_KEY', 'k1');
    await store.dispatch('checkout/restoreFlow', 'aurora');
    expect(deps.api.quote).toHaveBeenCalledTimes(1);
    expect(store.state.checkout.step).toBe('summary');
    expect(store.state.checkout.quote).not.toBeNull();
    expect(store.state.payment.idempotencyKey).toBe('k1');
  });

  it('restoreFlow falls back to details when the summary has no card token', async () => {
    const { store, deps } = seeded();
    store.commit('checkout/SET_STEP', 'summary');
    await store.dispatch('checkout/restoreFlow', 'aurora');
    expect(deps.api.quote).not.toHaveBeenCalled();
    expect(store.state.checkout.step).toBe('details');
    expect(store.state.ui.detailsOpen).toBe(true);
    expect(store.state.ui.detailsTab).toBe('card');
  });

  it('restoreFlow falls back to details on the delivery tab, where the quote error shows, when the quote fails', async () => {
    const api = fakeApi({ quote: vi.fn().mockRejectedValue(anApiError(500, 'HTTP_500')) });
    const { store } = seeded({ api });
    store.commit('checkout/SET_STEP', 'summary');
    store.commit('payment/SET_CARD_TOKEN', 'tok_1');
    await store.dispatch('checkout/restoreFlow', 'aurora');
    expect(store.state.checkout.step).toBe('details');
    expect(store.state.ui.detailsOpen).toBe(true);
    expect(store.state.ui.detailsTab).toBe('delivery');
    expect(store.state.checkout.quoteError).toBe('Mensaje del servidor');
  });

  it('restoreFlow opens the dialog for a restored details step', async () => {
    const { store } = seeded();
    store.commit('checkout/SET_STEP', 'details');
    await store.dispatch('checkout/restoreFlow', 'aurora');
    expect(store.state.ui.detailsOpen).toBe(true);
  });

  it('restoreFlow does nothing for another product or other steps', async () => {
    const { store } = seeded();
    store.commit('checkout/SET_STEP', 'details');
    await store.dispatch('checkout/restoreFlow', 'otra');
    expect(store.state.ui.detailsOpen).toBe(false);
    store.commit('checkout/SET_STEP', 'product');
    await store.dispatch('checkout/restoreFlow', 'aurora');
    expect(store.state.ui.detailsOpen).toBe(false);
    expect(store.state.checkout.step).toBe('product');
  });
});

const delivery = {
  fullName: 'Ana Pérez',
  email: 'ana@example.com',
  phone: '3001234567',
  cityCode: 'BOG',
  addressLine: 'Calle 1 # 2-3',
  addressDetail: '',
  acceptedTerms: true,
};

function interrupted(overrides = {}) {
  const ctx = seeded(overrides);
  const { store } = ctx;
  store.commit('checkout/PATCH_DELIVERY', delivery);
  store.commit('checkout/SET_STEP', 'summary');
  store.commit('checkout/SET_CARD_META', { brand: 'VISA', last4: '4242', installments: 1 });
  store.commit('payment/SET_CARD_TOKEN', 'tok_1');
  store.commit('payment/SET_IDEMPOTENCY_KEY', 'k1');
  store.commit('payment/SET_PAY_ATTEMPTED', true);
  return ctx;
}

describe('restoreFlow after an interrupted payment', () => {
  it('restoreFlow replays an attempted payment with the stored key and fresh acceptance tokens instead of quoting', async () => {
    const createTransaction = vi.fn().mockResolvedValue(aTransactionView());
    const { store, deps } = interrupted({ api: fakeApi({ createTransaction }) });
    expect(await store.dispatch('checkout/restoreFlow', 'aurora')).toBe('t1');
    expect(deps.api.quote).not.toHaveBeenCalled();
    expect(deps.api.getAcceptanceTokens).toHaveBeenCalledTimes(1);
    const [input, key] = createTransaction.mock.calls[0];
    expect(key).toBe('k1');
    expect(input.payment.acceptanceToken).toBe('acc');
    expect(input.payment.cardToken).toBe('tok_1');
    expect(store.state.checkout.step).toBe('result');
    expect(store.state.payment.transactionId).toBe('t1');
    expect(store.state.payment.payAttempted).toBe(false);
  });

  it('restoreFlow handles OUT_OF_STOCK on the replay like pay does', async () => {
    const createTransaction = vi.fn().mockRejectedValue(anApiError(409, 'OUT_OF_STOCK'));
    const { store, deps } = interrupted({ api: fakeApi({ createTransaction }) });
    expect(await store.dispatch('checkout/restoreFlow', 'aurora')).toBeNull();
    expect(deps.api.quote).not.toHaveBeenCalled();
    expect(store.state.checkout.step).toBe('product');
    expect(store.state.ui.pendingNotice).toBe(
      'Se agotaron las copias mientras pagabas. Revisa el stock.',
    );
    expect(store.state.payment.payAttempted).toBe(false);
  });

  it('restoreFlow shows the summary with the conflict message when the replay conflicts', async () => {
    const createTransaction = vi.fn().mockRejectedValue(anApiError(422, 'IDEMPOTENCY_CONFLICT'));
    const { store, deps } = interrupted({ api: fakeApi({ createTransaction }) });
    expect(await store.dispatch('checkout/restoreFlow', 'aurora')).toBeNull();
    expect(deps.api.quote).toHaveBeenCalledTimes(1);
    expect(store.state.checkout.step).toBe('summary');
    expect(store.state.checkout.quote).not.toBeNull();
    expect(store.state.payment.error).toBe(
      'Ya enviamos un pago con estos datos. Deja los datos como estaban para continuar.',
    );
    expect(store.state.payment.payAttempted).toBe(false);
  });

  it('restoreFlow falls back to the summary and keeps payAttempted when the replay fails without an answer', async () => {
    const createTransaction = vi.fn().mockRejectedValue(new NetworkError());
    const { store, deps } = interrupted({ api: fakeApi({ createTransaction }) });
    expect(await store.dispatch('checkout/restoreFlow', 'aurora')).toBeNull();
    expect(deps.api.quote).toHaveBeenCalledTimes(1);
    expect(store.state.checkout.step).toBe('summary');
    expect(store.state.payment.error).toBe(
      'No pudimos completar el pago. Puedes intentarlo de nuevo sin riesgo de un doble cobro.',
    );
    expect(store.state.payment.payAttempted).toBe(true);
    expect(store.state.payment.idempotencyKey).toBe('k1');
  });

  it('restoreFlow does not replay without a card token or outside the summary', async () => {
    const { store, deps } = interrupted();
    store.commit('payment/SET_CARD_TOKEN', null);
    await store.dispatch('checkout/restoreFlow', 'aurora');
    expect(deps.api.createTransaction).not.toHaveBeenCalled();
    expect(store.state.checkout.step).toBe('details');
    const other = interrupted();
    other.store.commit('checkout/SET_STEP', 'details');
    await other.store.dispatch('checkout/restoreFlow', 'aurora');
    expect(other.deps.api.createTransaction).not.toHaveBeenCalled();
    expect(other.store.state.ui.detailsOpen).toBe(true);
  });
});
