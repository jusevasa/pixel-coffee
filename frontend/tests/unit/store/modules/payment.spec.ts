import { fakeApi } from '@tests/support/factories/api.fake';
import { anApiError } from '@tests/support/factories/api-error.factory';
import { aProduct } from '@tests/support/factories/product.factory';
import { memoryStorage } from '@tests/support/factories/storage.fakes';
import { aStore } from '@tests/support/factories/store.factory';
import { fakeTokenizer } from '@tests/support/factories/tokenizer.fake';
import {
  aTransactionItemView,
  aTransactionView,
} from '@tests/support/factories/transaction-view.factory';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NetworkError } from '@/services/api/network.error';
import { RequestAbortedError } from '@/services/api/request-aborted.error';
import { TokenizationRejectedError } from '@/services/payments/tokenization-rejected.error';
import { TokenizationUnavailableError } from '@/services/payments/tokenization-unavailable.error';
import { bootTarget } from '@/store/resume/boot-target';
import { resumeTarget } from '@/store/resume/resume-target';

const delivery = {
  fullName: ' Laura Gómez ',
  email: ' Laura@Example.com ',
  phone: '+57 300 123 4567',
  cityCode: 'BOG',
  addressLine: ' Calle 1 # 2-3 ',
  addressDetail: '  ',
  acceptedTerms: true,
};

const card = {
  number: '4242 4242 4242 4242',
  holder: ' Laura Gómez ',
  expiry: '12/29',
  cvc: '123',
  installments: 3,
};

const FINAL_MESSAGE =
  'No pudimos completar el pago. Puedes intentarlo de nuevo sin riesgo de un doble cobro.';

async function prepared(overrides = {}) {
  const ctx = aStore(overrides);
  const { store } = ctx;
  store.commit('catalog/UPSERT_PRODUCT', aProduct());
  await store.dispatch('checkout/selectProduct', aProduct());
  await store.dispatch('checkout/updateDelivery', delivery);
  await store.dispatch('checkout/card/update', card);
  return ctx;
}

async function atSummary(overrides = {}) {
  const ctx = await prepared({
    tokenizer: fakeTokenizer({
      tokenize: vi.fn().mockResolvedValue({ token: 'tok_test_1', brand: 'VISA', lastFour: '4242' }),
    }),
    ...overrides,
  });
  await ctx.store.dispatch('payment/tokenizeCard');
  await ctx.store.dispatch('checkout/goToSummary');
  return ctx;
}

describe('payment module', () => {
  it('starts with every field in its initial value', () => {
    const { store } = aStore();
    expect(store.state.payment).toEqual({
      acceptance: null,
      providerName: null,
      cardToken: null,
      idempotencyKey: null,
      transactionId: null,
      reference: null,
      status: null,
      transaction: null,
      polling: 'idle',
      busy: null,
      error: null,
      payAttempted: false,
    });
  });

  it('mutations set each field and RESET restores the initial state', () => {
    const { store } = aStore();
    store.commit('payment/SET_TRANSACTION_ID', 't1');
    store.commit('payment/SET_REFERENCE', 'ref');
    store.commit('payment/SET_STATUS', 'PENDING');
    store.commit('payment/SET_POLLING', 'polling');
    store.commit('payment/SET_BUSY', 'paying');
    store.commit('payment/SET_ERROR', 'x');
    store.commit('payment/SET_ACCEPTANCE', null);
    store.commit('payment/SET_TRANSACTION', null);
    expect(store.state.payment.transactionId).toBe('t1');
    expect(store.state.payment.busy).toBe('paying');
    store.commit('payment/RESET');
    expect(store.state.payment.transactionId).toBeNull();
    expect(store.state.payment.polling).toBe('idle');
  });

  it('ensureIdempotencyKey only creates a key when there is none', async () => {
    const { store } = aStore();
    await store.dispatch('payment/ensureIdempotencyKey');
    await store.dispatch('payment/ensureIdempotencyKey');
    expect(store.state.payment.idempotencyKey).toBe('id-1');
  });

  describe('tokenizeCard', () => {
    it('tokenizeCard sends the card to the tokenizer, stores token and card meta, and drops the old idempotency key', async () => {
      const { store, deps } = await prepared({
        tokenizer: fakeTokenizer({
          tokenize: vi
            .fn()
            .mockResolvedValue({ token: 'tok_test_1', brand: 'VISA', lastFour: '4242' }),
        }),
      });
      store.commit('payment/SET_IDEMPOTENCY_KEY', 'old');
      const result = await store.dispatch('payment/tokenizeCard');
      expect(result).toBe(true);
      expect(deps.tokenizer.tokenize).toHaveBeenCalledWith({
        number: '4242424242424242',
        cvc: '123',
        expMonth: 12,
        expYear: 29,
        holder: 'Laura Gómez',
      });
      expect(store.state.payment.cardToken).toBe('tok_test_1');
      expect(store.state.checkout.cardMeta).toEqual({
        brand: 'VISA',
        last4: '4242',
        installments: 3,
      });
      expect(store.state.payment.idempotencyKey).toBeNull();
      expect(store.state.payment.busy).toBeNull();
      expect(store.state.checkout.card.number).toBe('');
      expect(store.state.checkout.card.cvc).toBe('');
      expect(store.state.checkout.card.expiry).toBe('');
    });

    it('tokenizeCard keeps the existing token when the card form is empty after a reload', async () => {
      const { store, deps } = aStore();
      store.commit('payment/SET_CARD_TOKEN', 'tok_kept');
      expect(await store.dispatch('payment/tokenizeCard')).toBe(true);
      expect(deps.tokenizer.tokenize).not.toHaveBeenCalled();
      expect(store.state.payment.cardToken).toBe('tok_kept');
    });

    it('tokenizeCard reuses the token on a second call in the same session', async () => {
      const { store, deps } = await prepared({
        tokenizer: fakeTokenizer({
          tokenize: vi
            .fn()
            .mockResolvedValue({ token: 'tok_test_1', brand: 'VISA', lastFour: '4242' }),
        }),
      });
      expect(await store.dispatch('payment/tokenizeCard')).toBe(true);
      await store.dispatch('payment/ensureIdempotencyKey');
      const key = store.state.payment.idempotencyKey;
      expect(await store.dispatch('payment/tokenizeCard')).toBe(true);
      expect(deps.tokenizer.tokenize).toHaveBeenCalledTimes(1);
      expect(store.state.payment.cardToken).toBe('tok_test_1');
      expect(store.state.payment.idempotencyKey).toBe(key);
      expect(store.state.checkout.card.holder).toBe(' Laura Gómez ');
    });

    it('tokenizeCard goes to the card tab when the form is invalid', async () => {
      const { store, deps } = aStore();
      await store.dispatch('checkout/card/update', { number: '4242' });
      await store.dispatch('ui/setDetailsTab', 'delivery');
      expect(await store.dispatch('payment/tokenizeCard')).toBe(false);
      expect(store.state.ui.detailsTab).toBe('card');
      expect(deps.tokenizer.tokenize).not.toHaveBeenCalled();
    });

    it('tokenizeCard shows a Spanish error and stays in details when the gateway rejects', async () => {
      const tokenizer = fakeTokenizer({
        tokenize: vi.fn().mockRejectedValue(new TokenizationRejectedError(422)),
      });
      const { store } = await prepared({ tokenizer });
      store.commit('checkout/SET_STEP', 'details');
      expect(await store.dispatch('payment/tokenizeCard')).toBe(false);
      expect(store.state.payment.error).toBe(
        'La pasarela de pago no aceptó la tarjeta. Revisa los datos.',
      );
      expect(store.state.payment.cardToken).toBeNull();
      expect(store.state.checkout.step).toBe('details');
      expect(store.state.payment.busy).toBeNull();
      expect(store.state.checkout.card.number).toBe('4242 4242 4242 4242');
    });

    it('tokenizeCard reports a connection error when the gateway is unreachable', async () => {
      const tokenizer = fakeTokenizer({ tokenize: vi.fn().mockRejectedValue(new NetworkError()) });
      const { store } = await prepared({ tokenizer });
      expect(await store.dispatch('payment/tokenizeCard')).toBe(false);
      expect(store.state.payment.error).toBe(
        'No pudimos conectar con la pasarela de pago. Intenta de nuevo.',
      );
    });
  });

  describe('tokenizer availability', () => {
    it('shows the neutral message when the tokenizer is unavailable', async () => {
      const tokenizer = fakeTokenizer({
        tokenize: vi.fn().mockRejectedValue(new TokenizationUnavailableError()),
      });
      const { store } = await prepared({ tokenizer });
      expect(await store.dispatch('payment/tokenizeCard')).toBe(false);
      expect(store.state.payment.error).toBe(
        'No pudimos conectar con la pasarela de pago. Intenta de nuevo.',
      );
    });
  });

  describe('pay', () => {
    it('pay fetches fresh acceptance tokens and posts the transaction', async () => {
      const calls: string[] = [];
      const api = fakeApi({
        getAcceptanceTokens: vi.fn().mockImplementation(async () => {
          calls.push('tokens');
          return {
            acceptanceToken: 'acc_fresh',
            acceptancePermalink: 'https://example.com/a',
            personalAuthToken: 'per_fresh',
            personalAuthPermalink: 'https://example.com/p',
          };
        }),
        createTransaction: vi.fn().mockImplementation(async () => {
          calls.push('create');
          return aTransactionView();
        }),
      });
      const { store } = await atSummary({ api });
      const id = await store.dispatch('payment/pay');
      expect(id).toBe('t1');
      expect(calls).toEqual(['tokens', 'create']);
      const [input, key] = vi.mocked(api.createTransaction).mock.calls[0];
      expect(key).toBe('id-1');
      expect(input).toEqual({
        items: [{ productId: 'p1', quantity: 1 }],
        customer: { email: 'laura@example.com', fullName: 'Laura Gómez', phone: '3001234567' },
        delivery: { cityCode: 'BOG', addressLine: 'Calle 1 # 2-3' },
        payment: {
          cardToken: 'tok_test_1',
          installments: 3,
          brand: 'VISA',
          last4: '4242',
          acceptanceToken: 'acc_fresh',
          personalAuthToken: 'per_fresh',
        },
      });
      expect(store.state.payment.transactionId).toBe('t1');
      expect(store.state.payment.reference).toBe('PC-0001');
      expect(store.state.payment.status).toBe('PENDING');
      expect(store.state.checkout.step).toBe('result');
      expect(store.state.payment.busy).toBeNull();
      expect(store.state.payment.acceptance).toBeNull();
    });

    it('pay ignores a second dispatch while the first is still in flight', async () => {
      const createTransaction = vi.fn().mockResolvedValue(aTransactionView());
      const api = fakeApi({ createTransaction });
      const { store } = await atSummary({ api });
      const first = store.dispatch('payment/pay');
      const second = store.dispatch('payment/pay');
      expect(await second).toBeNull();
      expect(await first).toBe('t1');
      expect(createTransaction).toHaveBeenCalledTimes(1);
    });

    it('pay posts the transaction without a cancellation signal', async () => {
      const api = fakeApi({ createTransaction: vi.fn().mockResolvedValue(aTransactionView()) });
      const { store } = await atSummary({ api });
      await store.dispatch('payment/pay');
      const call = vi.mocked(api.createTransaction).mock.calls[0];
      expect(call[2]?.signal).toBeUndefined();
    });

    it('pay sends the address detail when present', async () => {
      const api = fakeApi({ createTransaction: vi.fn().mockResolvedValue(aTransactionView()) });
      const { store } = await atSummary({ api });
      await store.dispatch('checkout/updateDelivery', { addressDetail: ' Apto 4 ' });
      await store.dispatch('payment/pay');
      const [input] = vi.mocked(api.createTransaction).mock.calls[0];
      expect(input.delivery.addressDetail).toBe('Apto 4');
    });

    it('pay does nothing when the flow is not ready', async () => {
      const { store, deps } = aStore();
      expect(store.getters['payment/canPay']).toBe(false);
      expect(await store.dispatch('payment/pay')).toBeNull();
      expect(deps.api.getAcceptanceTokens).not.toHaveBeenCalled();
    });

    it('pay after reload reuses the idempotency key and fetches fresh acceptance tokens', async () => {
      const api = fakeApi({ createTransaction: vi.fn().mockResolvedValue(aTransactionView()) });
      const { store } = await atSummary({ api });
      store.commit('payment/SET_IDEMPOTENCY_KEY', 'k1');
      store.commit('payment/SET_ACCEPTANCE', null);
      store.commit('checkout/SET_QUOTE', null);
      await store.dispatch('checkout/restoreFlow', 'aurora');
      await store.dispatch('payment/pay');
      expect(api.getAcceptanceTokens).toHaveBeenCalledTimes(1);
      expect(vi.mocked(api.createTransaction).mock.calls[0][1]).toBe('k1');
    });

    it('pay with OUT_OF_STOCK returns to the product with a notice and refreshes stock', async () => {
      const api = fakeApi({
        createTransaction: vi.fn().mockRejectedValue(anApiError(409, 'OUT_OF_STOCK')),
      });
      const { store } = await prepared({ api });
      await store.dispatch('checkout/setQuantity', 3);
      await store.dispatch('payment/tokenizeCard');
      await store.dispatch('checkout/goToSummary');
      vi.mocked(api.getProduct).mockResolvedValue(aProduct({ stock: 1 }));
      store.commit('ui/SET_DETAILS', { open: true });
      expect(await store.dispatch('payment/pay')).toBeNull();
      expect(store.state.checkout.step).toBe('product');
      expect(store.state.checkout.quote).toBeNull();
      expect(store.state.ui.detailsOpen).toBe(false);
      expect(store.state.ui.pendingNotice).toBe(
        'Se agotaron las copias mientras pagabas. Revisa el stock.',
      );
      expect(api.getProduct).toHaveBeenCalledWith('aurora', { signal: undefined });
      expect(store.state.catalog.current?.stock).toBe(1);
      expect(store.state.checkout.quantity).toBe(1);
      expect(store.state.payment.busy).toBeNull();
    });

    it('pay with VALIDATION_ERROR goes back to details on the delivery tab with the server messages', async () => {
      const api = fakeApi({
        createTransaction: vi.fn().mockRejectedValue(
          anApiError(400, 'VALIDATION_ERROR', {
            'customer.email': 'Correo inválido',
            'delivery.addressLine': 'Dirección muy corta',
          }),
        ),
      });
      const { store } = await atSummary({ api });
      await store.dispatch('catalog/fetchDeliveryOptions');
      expect(await store.dispatch('payment/pay')).toBeNull();
      expect(store.state.checkout.step).toBe('details');
      expect(store.state.ui.detailsOpen).toBe(true);
      expect(store.state.ui.detailsTab).toBe('delivery');
      expect(store.state.checkout.serverErrors).toEqual({
        email: 'Correo inválido',
        addressLine: 'Dirección muy corta',
      });
      expect(store.getters['checkout/visibleDeliveryErrors'].email).toBe('Correo inválido');
      await store.dispatch('checkout/updateDelivery', { email: 'otro@example.com' });
      expect(store.state.checkout.serverErrors).toEqual({ addressLine: 'Dirección muy corta' });
    });

    it('pay with VALIDATION_ERROR on unknown fields shows the message as a payment error', async () => {
      const api = fakeApi({
        createTransaction: vi
          .fn()
          .mockRejectedValue(anApiError(400, 'VALIDATION_ERROR', { 'payment.cardToken': 'x' })),
      });
      const { store } = await atSummary({ api });
      await store.dispatch('payment/pay');
      expect(store.state.payment.error).toBe('Hay datos inválidos');
      expect(store.state.checkout.step).toBe('summary');
      expect(store.state.checkout.serverErrors).toEqual({});
    });

    it('pay with IDEMPOTENCY_CONFLICT keeps the key and asks for the original data without suggesting another card', async () => {
      const api = fakeApi({
        createTransaction: vi.fn().mockRejectedValue(anApiError(422, 'IDEMPOTENCY_CONFLICT')),
      });
      const { store } = await atSummary({ api });
      store.commit('payment/SET_IDEMPOTENCY_KEY', 'k1');
      expect(await store.dispatch('payment/pay')).toBeNull();
      expect(store.state.payment.idempotencyKey).toBe('k1');
      expect(store.state.checkout.step).toBe('summary');
      expect(store.state.payment.error).toBe(
        'Ya enviamos un pago con estos datos. Deja los datos como estaban para continuar.',
      );
      expect(store.state.payment.error).not.toContain('tarjeta');
    });

    it('pay with a network error keeps the key so the retry is safe', async () => {
      const createTransaction = vi
        .fn()
        .mockRejectedValueOnce(new NetworkError())
        .mockResolvedValueOnce(aTransactionView());
      const api = fakeApi({ createTransaction });
      const { store } = await atSummary({ api });
      const key = store.state.payment.idempotencyKey;
      expect(key).toBeTruthy();
      expect(await store.dispatch('payment/pay')).toBeNull();
      expect(store.state.payment.error).toBe(FINAL_MESSAGE);
      expect(store.state.payment.idempotencyKey).toBe(key);
      expect(store.state.checkout.step).toBe('summary');
      expect(await store.dispatch('payment/pay')).toBe('t1');
      expect(createTransaction.mock.calls[1][1]).toBe(key);
    });

    it('pay with a throttled response shows the generic message and keeps the key', async () => {
      const api = fakeApi({
        createTransaction: vi.fn().mockRejectedValue(anApiError(429, 'TOO_MANY', {}, 'Espera')),
      });
      const { store } = await atSummary({ api });
      await store.dispatch('payment/pay');
      expect(store.state.payment.error).toBe(FINAL_MESSAGE);
      expect(store.state.payment.idempotencyKey).toBe('id-1');
    });

    it('pay with a server error or failing acceptance tokens shows the generic message', async () => {
      const api = fakeApi({
        createTransaction: vi.fn().mockRejectedValue(anApiError(500, 'HTTP_500')),
        getAcceptanceTokens: vi.fn().mockRejectedValueOnce(new NetworkError()).mockResolvedValue({
          acceptanceToken: 'a',
          acceptancePermalink: 'x',
          personalAuthToken: 'p',
          personalAuthPermalink: 'y',
        }),
      });
      const { store } = await atSummary({ api });
      await store.dispatch('payment/pay');
      expect(api.createTransaction).not.toHaveBeenCalled();
      expect(store.state.payment.error).toBe(FINAL_MESSAGE);
      await store.dispatch('payment/pay');
      expect(store.state.payment.error).toBe(FINAL_MESSAGE);
      expect(store.state.payment.idempotencyKey).toBe('id-1');
    });

    it('payAttempted is cleared on a known error and kept on a network error', async () => {
      const cases: [unknown, boolean][] = [
        [new NetworkError(), true],
        [anApiError(502, 'GATEWAY_UNAVAILABLE'), true],
        [anApiError(500, 'HTTP_500'), true],
        [new Error('boom'), true],
        [anApiError(409, 'OUT_OF_STOCK'), false],
        [anApiError(400, 'VALIDATION_ERROR', { 'customer.email': 'Correo inválido' }), false],
        [anApiError(422, 'IDEMPOTENCY_CONFLICT'), false],
        [anApiError(429, 'RATE_LIMITED'), false],
      ];
      for (const [error, kept] of cases) {
        const during: boolean[] = [];
        let read: () => boolean = () => false;
        const createTransaction = vi.fn().mockImplementation(async () => {
          during.push(read());
          throw error;
        });
        const { store } = await atSummary({ api: fakeApi({ createTransaction }) });
        read = () => store.state.payment.payAttempted;
        expect(store.state.payment.payAttempted).toBe(false);
        await store.dispatch('payment/pay');
        expect(during, String(error)).toEqual([true]);
        expect(store.state.payment.payAttempted, String(error)).toBe(kept);
      }
    });

    it('pay leaves payAttempted alone when the acceptance tokens fail', async () => {
      const api = fakeApi({ getAcceptanceTokens: vi.fn().mockRejectedValue(new NetworkError()) });
      const { store } = await atSummary({ api });
      await store.dispatch('payment/pay');
      expect(api.createTransaction).not.toHaveBeenCalled();
      expect(store.state.payment.payAttempted).toBe(false);
    });

    it('pay clears payAttempted once the transaction comes back', async () => {
      const during: boolean[] = [];
      let read: () => boolean = () => false;
      const createTransaction = vi.fn().mockImplementation(async () => {
        during.push(read());
        return aTransactionView();
      });
      const { store } = await atSummary({ api: fakeApi({ createTransaction }) });
      read = () => store.state.payment.payAttempted;
      expect(await store.dispatch('payment/pay')).toBe('t1');
      expect(during).toEqual([true]);
      expect(store.state.payment.payAttempted).toBe(false);
    });

    it('pay never leaks card data into errors', async () => {
      const api = fakeApi({
        createTransaction: vi.fn().mockRejectedValue(new Error('4242424242424242')),
      });
      const { store } = await atSummary({ api });
      await store.dispatch('payment/pay');
      expect(JSON.stringify(store.state.payment)).not.toContain('4242424242424242');
    });
  });

  describe('polling and loading', () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    it('pollTransaction polls every 2 s until a final status', async () => {
      vi.useFakeTimers();
      const getTransaction = vi
        .fn()
        .mockResolvedValueOnce(aTransactionView({ status: 'PENDING' }))
        .mockResolvedValueOnce(aTransactionView({ status: 'PENDING' }))
        .mockResolvedValueOnce(
          aTransactionView({
            status: 'APPROVED',
            items: [
              aTransactionItemView({ product: { ...aTransactionItemView().product, stock: 2 } }),
            ],
          }),
        );
      const { store } = aStore({ api: fakeApi({ getTransaction }) });
      store.commit('catalog/UPSERT_PRODUCT', aProduct());
      const done = store.dispatch('payment/pollTransaction', 't1');
      await vi.advanceTimersByTimeAsync(0);
      expect(getTransaction).toHaveBeenCalledTimes(1);
      expect(store.state.payment.polling).toBe('polling');
      await vi.advanceTimersByTimeAsync(1999);
      expect(getTransaction).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(1);
      expect(getTransaction).toHaveBeenCalledTimes(2);
      await vi.advanceTimersByTimeAsync(2000);
      await done;
      expect(getTransaction).toHaveBeenCalledTimes(3);
      expect(store.state.payment.polling).toBe('idle');
      expect(store.state.payment.status).toBe('APPROVED');
      expect(store.getters['payment/isFinal']).toBe(true);
      expect(store.state.catalog.current?.stock).toBe(2);
    });

    it('a polled view applies the stock of every item', async () => {
      const first = aTransactionItemView({
        product: { ...aTransactionItemView().product, id: 'p1', stock: 2 },
      });
      const second = aTransactionItemView({
        product: { ...aTransactionItemView().product, id: 'p2', slug: 'bruma', stock: 7 },
      });
      const getTransaction = vi
        .fn()
        .mockResolvedValue(aTransactionView({ status: 'APPROVED', items: [first, second] }));
      const { store } = aStore({ api: fakeApi({ getTransaction }) });
      store.commit('catalog/UPSERT_PRODUCT', aProduct({ id: 'p1', stock: 5 }));
      store.commit('catalog/UPSERT_PRODUCT', aProduct({ id: 'p2', slug: 'bruma', stock: 9 }));
      await store.dispatch('payment/pollTransaction', 't1');
      const stocks = Object.fromEntries(
        store.state.catalog.products.map((item) => [item.id, item.stock]),
      );
      expect(stocks).toEqual({ p1: 2, p2: 7 });
    });

    it('pollTransaction stops after 60 s with timeout', async () => {
      vi.useFakeTimers();
      const getTransaction = vi.fn().mockResolvedValue(aTransactionView());
      const { store } = aStore({ api: fakeApi({ getTransaction }), now: () => new Date() });
      const done = store.dispatch('payment/pollTransaction', 't1');
      await vi.advanceTimersByTimeAsync(120000);
      await done;
      expect(getTransaction).toHaveBeenCalledTimes(30);
      expect(store.state.payment.polling).toBe('timeout');
      expect(store.getters['payment/isFinal']).toBe(false);
    });

    it('pollTransaction gives up at 60 s of wall-clock time even when each request is slow', async () => {
      vi.useFakeTimers();
      const getTransaction = vi
        .fn()
        .mockImplementation(
          () => new Promise((resolve) => setTimeout(() => resolve(aTransactionView()), 10_000)),
        );
      const { store } = aStore({ api: fakeApi({ getTransaction }), now: () => new Date() });
      const done = store.dispatch('payment/pollTransaction', 't1');
      await vi.advanceTimersByTimeAsync(59_000);
      expect(store.state.payment.polling).toBe('polling');
      await vi.advanceTimersByTimeAsync(1_000);
      await done;
      expect(store.state.payment.polling).toBe('timeout');
      expect(getTransaction).toHaveBeenCalledTimes(5);
      await vi.advanceTimersByTimeAsync(60_000);
      expect(getTransaction).toHaveBeenCalledTimes(5);
    });

    it('pollTransaction keeps the attempt cap as a backstop when the clock does not move', async () => {
      vi.useFakeTimers();
      const getTransaction = vi.fn().mockResolvedValue(aTransactionView());
      const frozen = new Date('2026-12-14T12:00:00Z');
      const { store } = aStore({ api: fakeApi({ getTransaction }), now: () => frozen });
      const done = store.dispatch('payment/pollTransaction', 't1');
      await vi.advanceTimersByTimeAsync(120000);
      await done;
      expect(getTransaction).toHaveBeenCalledTimes(30);
      expect(store.state.payment.polling).toBe('timeout');
    });

    it('pollTransaction sets error when the backend is unreachable', async () => {
      vi.useFakeTimers();
      const api = fakeApi({ getTransaction: vi.fn().mockRejectedValue(new NetworkError()) });
      const { store } = aStore({ api });
      await store.dispatch('payment/pollTransaction', 't1');
      expect(store.state.payment.polling).toBe('error');
      expect(api.createTransaction).not.toHaveBeenCalled();
      expect(api.getTransaction).toHaveBeenCalledTimes(1);
    });

    it('stopPolling ends the loop at its next tick', async () => {
      vi.useFakeTimers();
      const getTransaction = vi.fn().mockResolvedValue(aTransactionView());
      const { store } = aStore({ api: fakeApi({ getTransaction }) });
      const done = store.dispatch('payment/pollTransaction', 't1');
      await vi.advanceTimersByTimeAsync(0);
      await store.dispatch('payment/stopPolling');
      await vi.advanceTimersByTimeAsync(10000);
      await done;
      expect(getTransaction).toHaveBeenCalledTimes(1);
      expect(store.state.payment.polling).toBe('idle');
    });

    it('starting a new poll ends the previous loop', async () => {
      vi.useFakeTimers();
      const getTransaction = vi.fn().mockResolvedValue(aTransactionView());
      const { store } = aStore({ api: fakeApi({ getTransaction }) });
      const first = store.dispatch('payment/pollTransaction', 't1');
      await vi.advanceTimersByTimeAsync(0);
      const second = store.dispatch('payment/pollTransaction', 't1');
      await vi.advanceTimersByTimeAsync(2000);
      await store.dispatch('payment/stopPolling');
      await vi.advanceTimersByTimeAsync(2000);
      await Promise.all([first, second]);
      expect(getTransaction).toHaveBeenCalledTimes(3);
    });

    it('stopPolling keeps a timeout state untouched', async () => {
      const { store } = aStore();
      store.commit('payment/SET_POLLING', 'timeout');
      await store.dispatch('payment/stopPolling');
      expect(store.state.payment.polling).toBe('timeout');
    });

    it('stopPolling during an in-flight request discards its result', async () => {
      let resolve: (value: ReturnType<typeof aTransactionView>) => void = () => {};
      const getTransaction = vi.fn().mockImplementation(
        () =>
          new Promise((r) => {
            resolve = r;
          }),
      );
      const { store } = aStore({ api: fakeApi({ getTransaction }) });
      const done = store.dispatch('payment/pollTransaction', 't1');
      await store.dispatch('payment/stopPolling');
      resolve(aTransactionView({ status: 'APPROVED' }));
      await done;
      expect(store.state.payment.status).toBeNull();
    });

    it('stopPolling aborts the in-flight getTransaction signal without flagging an error', async () => {
      const signals: AbortSignal[] = [];
      const getTransaction = vi.fn().mockImplementation(
        (_id: string, options?: { signal?: AbortSignal }) =>
          new Promise((_resolve, reject) => {
            const signal = options?.signal as AbortSignal;
            signals.push(signal);
            signal.addEventListener('abort', () => reject(new RequestAbortedError()));
          }),
      );
      const { store } = aStore({ api: fakeApi({ getTransaction }) });
      const done = store.dispatch('payment/pollTransaction', 't1');
      await Promise.resolve();
      expect(signals[0].aborted).toBe(false);
      await store.dispatch('payment/stopPolling');
      expect(signals[0].aborted).toBe(true);
      await done;
      expect(store.state.payment.polling).toBe('idle');
    });

    it('stopPolling during the wait between polls ends the poll at once', async () => {
      vi.useFakeTimers();
      const getTransaction = vi.fn().mockResolvedValue(aTransactionView());
      const { store } = aStore({ api: fakeApi({ getTransaction }) });
      const done = store.dispatch('payment/pollTransaction', 't1');
      await vi.advanceTimersByTimeAsync(0);
      expect(getTransaction).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(500);
      await store.dispatch('payment/stopPolling');
      await done;
      await vi.advanceTimersByTimeAsync(10_000);
      expect(getTransaction).toHaveBeenCalledTimes(1);
      expect(vi.getTimerCount()).toBe(0);
    });

    it('an aborted loadTransaction returns null and sets neither error nor polling', async () => {
      const getTransaction = vi.fn().mockRejectedValue(new RequestAbortedError());
      const { store } = aStore({ api: fakeApi({ getTransaction }) });
      const controller = new AbortController();
      const result = await store.dispatch('payment/loadTransaction', {
        id: 't1',
        signal: controller.signal,
      });
      expect(result).toBeNull();
      expect(getTransaction).toHaveBeenCalledWith('t1', { signal: controller.signal });
      expect(store.state.payment.error).toBeNull();
      expect(store.state.payment.polling).toBe('idle');
    });

    it('loadTransaction reads the order once', async () => {
      const api = fakeApi({
        getTransaction: vi.fn().mockResolvedValue(aTransactionView({ status: 'DECLINED' })),
      });
      const { store } = aStore({ api });
      const view = await store.dispatch('payment/loadTransaction', { id: 't1' });
      expect(view?.id).toBe('t1');
      expect(store.state.payment.transactionId).toBe('t1');
      expect(store.state.payment.reference).toBe('PC-0001');
      expect(store.state.payment.status).toBe('DECLINED');
      expect(store.state.payment.transaction?.id).toBe('t1');
    });

    it('loadTransaction reports an error when the order cannot be read', async () => {
      const api = fakeApi({ getTransaction: vi.fn().mockRejectedValue(new NetworkError()) });
      const { store } = aStore({ api });
      expect(await store.dispatch('payment/loadTransaction', { id: 't1' })).toBeNull();
      expect(store.state.payment.polling).toBe('error');
      expect(store.state.payment.error).toBe('No pudimos consultar tu pedido');
    });

    it('loadTransaction marks an unknown order as not found and forgets it when it was the stored one', async () => {
      const api = fakeApi({
        getTransaction: vi.fn().mockRejectedValue(anApiError(404, 'NOT_FOUND')),
      });
      const { store } = aStore({ api });
      store.commit('payment/SET_TRANSACTION_ID', 't1');
      store.commit('payment/SET_REFERENCE', 'PC-0001');
      store.commit('payment/SET_STATUS', 'PENDING');
      expect(await store.dispatch('payment/loadTransaction', { id: 't1' })).toBeNull();
      expect(store.state.payment.polling).toBe('notFound');
      expect(store.state.payment.error).toBeNull();
      expect(store.state.payment.transactionId).toBeNull();
      expect(store.state.payment.reference).toBeNull();
      expect(store.state.payment.status).toBeNull();
      expect(resumeTarget(store.state)).toBeNull();
    });

    it('loadTransaction keeps the stored order when another id is not found', async () => {
      const api = fakeApi({
        getTransaction: vi.fn().mockRejectedValue(anApiError(404, 'NOT_FOUND')),
      });
      const { store } = aStore({ api });
      store.commit('payment/SET_TRANSACTION_ID', 't1');
      await store.dispatch('payment/loadTransaction', { id: 'otro' });
      expect(store.state.payment.polling).toBe('notFound');
      expect(store.state.payment.transactionId).toBe('t1');
    });

    it('pollTransaction marks an unknown order as not found', async () => {
      const api = fakeApi({
        getTransaction: vi.fn().mockRejectedValue(anApiError(404, 'NOT_FOUND')),
      });
      const { store } = aStore({ api });
      await store.dispatch('payment/pollTransaction', 't1');
      expect(store.state.payment.polling).toBe('notFound');
      expect(api.getTransaction).toHaveBeenCalledTimes(1);
    });

    it('loadTransaction clears an earlier not found state once an order loads', async () => {
      const getTransaction = vi
        .fn()
        .mockRejectedValueOnce(anApiError(404, 'NOT_FOUND'))
        .mockResolvedValue(aTransactionView({ status: 'DECLINED' }));
      const { store } = aStore({ api: fakeApi({ getTransaction }) });
      await store.dispatch('payment/loadTransaction', { id: 'otro' });
      await store.dispatch('payment/loadTransaction', { id: 't1' });
      expect(store.state.payment.polling).toBe('idle');
    });

    it('loadTransaction clears an earlier network error once the order loads', async () => {
      const getTransaction = vi
        .fn()
        .mockRejectedValueOnce(new NetworkError())
        .mockResolvedValue(aTransactionView({ status: 'DECLINED' }));
      const { store } = aStore({ api: fakeApi({ getTransaction }) });
      await store.dispatch('payment/loadTransaction', { id: 't1' });
      expect(store.state.payment.polling).toBe('error');
      await store.dispatch('payment/loadTransaction', { id: 't1' });
      expect(store.state.payment.polling).toBe('idle');
      expect(store.state.payment.status).toBe('DECLINED');
    });

    it('loadAcceptanceLinks stores the links and reports failures', async () => {
      const { store } = aStore();
      await store.dispatch('payment/loadAcceptanceLinks');
      expect(store.state.payment.acceptance?.acceptancePermalink).toBe('https://example.com/acc');
      const failing = aStore({
        api: fakeApi({ getAcceptanceTokens: vi.fn().mockRejectedValue(new NetworkError()) }),
      });
      await failing.store.dispatch('payment/loadAcceptanceLinks');
      expect(failing.store.state.payment.error).toBe('No pudimos cargar los términos');
    });

    it('loadAcceptanceLinks stores the provider display name', async () => {
      const { store } = aStore();
      await store.dispatch('payment/loadAcceptanceLinks');
      expect(store.state.payment.providerName).toBe('Wompi');
    });

    it('loads the terms even when the payment config fails', async () => {
      const { store } = aStore({ paymentConfig: vi.fn().mockRejectedValue(new NetworkError()) });
      await store.dispatch('payment/loadAcceptanceLinks');
      expect(store.state.payment.providerName).toBeNull();
      expect(store.state.payment.acceptance?.acceptancePermalink).toBe('https://example.com/acc');
      expect(store.state.payment.error).toBeNull();
    });

    it('loadAcceptanceLinks clears an earlier terms error when it succeeds', async () => {
      const getAcceptanceTokens = vi
        .fn()
        .mockRejectedValueOnce(new NetworkError())
        .mockResolvedValue({
          acceptanceToken: 'a',
          acceptancePermalink: 'https://example.com/acc',
          personalAuthToken: 'p',
          personalAuthPermalink: 'https://example.com/per',
        });
      const { store } = aStore({ api: fakeApi({ getAcceptanceTokens }) });
      await store.dispatch('payment/loadAcceptanceLinks');
      expect(store.state.payment.error).toBe('No pudimos cargar los términos');
      await store.dispatch('payment/loadAcceptanceLinks');
      expect(store.state.payment.error).toBeNull();
      expect(store.state.payment.acceptance).not.toBeNull();
    });
  });

  describe('final status', () => {
    it('a final status clears token, key, cardMeta, quote and acceptedTerms but keeps transaction, productId and quantity', async () => {
      const api = fakeApi({
        createTransaction: vi.fn().mockResolvedValue(aTransactionView({ status: 'PENDING' })),
        getTransaction: vi.fn().mockResolvedValue(aTransactionView({ status: 'DECLINED' })),
      });
      const { store } = await prepared({ api });
      await store.dispatch('checkout/setQuantity', 2);
      await store.dispatch('payment/tokenizeCard');
      await store.dispatch('checkout/goToSummary');
      expect(await store.dispatch('payment/pay')).toBe('t1');
      expect(store.state.payment.cardToken).toBe('tok_1');
      expect(store.state.payment.idempotencyKey).toBe('id-1');
      expect(store.state.checkout.delivery.acceptedTerms).toBe(true);
      await store.dispatch('payment/pollTransaction', 't1');
      const { payment, checkout } = store.state;
      expect(payment.cardToken).toBeNull();
      expect(payment.idempotencyKey).toBeNull();
      expect(checkout.cardMeta).toBeNull();
      expect(checkout.quote).toBeNull();
      expect(checkout.delivery.acceptedTerms).toBe(false);
      expect(checkout.delivery.email).toBe(delivery.email);
      expect(payment.transactionId).toBe('t1');
      expect(payment.status).toBe('DECLINED');
      expect(payment.transaction?.id).toBe('t1');
      expect(checkout.productId).toBe('p1');
      expect(checkout.slug).toBe('aurora');
      expect(checkout.quantity).toBe(2);
    });

    it('leaving an approved order by the header then buying again needs a new card token and a new idempotency key, and a reload from / does not redirect to the old order', async () => {
      const storage = memoryStorage();
      const tokenizeCard = vi
        .fn()
        .mockResolvedValueOnce({ token: 'tok_test_1', brand: 'VISA', lastFour: '4242' })
        .mockResolvedValueOnce({ token: 'tok_test_2', brand: 'VISA', lastFour: '4242' });
      const createTransaction = vi
        .fn()
        .mockResolvedValueOnce(
          aTransactionView({
            status: 'APPROVED',
            items: [aTransactionItemView({ assignedCopies: [4] })],
          }),
        )
        .mockResolvedValueOnce(aTransactionView({ id: 't2', reference: 'PC-0002' }));
      const api = fakeApi({ createTransaction });
      const { store } = await atSummary({
        api,
        storage,
        tokenizer: fakeTokenizer({ tokenize: tokenizeCard }),
      });
      expect(await store.dispatch('payment/pay')).toBe('t1');

      const reloaded = aStore({ storage });
      expect(reloaded.store.state.payment.transactionId).toBe('t1');
      expect(bootTarget(reloaded.store.state, 'collection')).toBeNull();

      await store.dispatch('checkout/selectProduct', aProduct());
      await store.dispatch('checkout/startDetails');
      await store.dispatch('checkout/goToSummary');
      expect(store.state.checkout.step).toBe('details');
      expect(store.state.ui.detailsTab).toBe('delivery');
      await store.dispatch('checkout/updateDelivery', { acceptedTerms: true });
      await store.dispatch('checkout/goToSummary');
      expect(store.state.checkout.step).toBe('details');
      expect(store.state.ui.detailsTab).toBe('card');
      await store.dispatch('checkout/card/update', card);
      expect(await store.dispatch('payment/tokenizeCard')).toBe(true);
      await store.dispatch('checkout/goToSummary');
      expect(store.state.checkout.step).toBe('summary');
      expect(await store.dispatch('payment/pay')).toBe('t2');
      const [first, second] = createTransaction.mock.calls;
      expect(first[0].payment.cardToken).toBe('tok_test_1');
      expect(first[1]).toBe('id-1');
      expect(second[0].payment.cardToken).toBe('tok_test_2');
      expect(second[1]).toBe('id-2');
    });
  });

  describe('retry and reset', () => {
    it('retryWithNewCard clears the card token, key and transaction, keeps the terms links and opens the card tab', async () => {
      const { store } = await atSummary();
      await store.dispatch('payment/loadAcceptanceLinks');
      store.commit('payment/SET_TRANSACTION_ID', 't1');
      store.commit('payment/SET_REFERENCE', 'PC');
      store.commit('payment/SET_STATUS', 'DECLINED');
      store.commit('payment/SET_TRANSACTION', aTransactionView());
      store.commit('payment/SET_ERROR', 'x');
      store.commit('payment/SET_POLLING', 'timeout');
      store.commit('checkout/SET_STEP', 'result');
      await store.dispatch('payment/retryWithNewCard');
      const { payment, checkout, ui } = store.state;
      expect(payment.cardToken).toBeNull();
      expect(payment.idempotencyKey).toBeNull();
      expect(payment.transactionId).toBeNull();
      expect(payment.reference).toBeNull();
      expect(payment.status).toBeNull();
      expect(payment.transaction).toBeNull();
      expect(payment.error).toBeNull();
      expect(payment.polling).toBe('idle');
      expect(payment.acceptance?.acceptancePermalink).toBe('https://example.com/acc');
      expect(checkout.cardMeta).toBeNull();
      expect(checkout.quote).toBeNull();
      expect(checkout.step).toBe('details');
      expect(ui.detailsOpen).toBe(true);
      expect(ui.detailsTab).toBe('card');
    });

    it('reset clears the payment state', async () => {
      const { store } = aStore();
      store.commit('payment/SET_TRANSACTION_ID', 't1');
      store.commit('payment/SET_POLLING', 'polling');
      await store.dispatch('payment/reset');
      expect(store.state.payment.transactionId).toBeNull();
      expect(store.state.payment.polling).toBe('idle');
    });
  });
});
