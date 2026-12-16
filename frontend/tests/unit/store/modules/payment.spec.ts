import { fakeApi } from '@tests/support/factories/api.fake';
import { anApiError, anOutOfStockError } from '@tests/support/factories/api-error.factory';
import { aProduct } from '@tests/support/factories/product.factory';
import { memoryStorage } from '@tests/support/factories/storage.fakes';
import { aStore } from '@tests/support/factories/store.factory';
import { fakeTokenizer } from '@tests/support/factories/tokenizer.fake';
import {
  aTransactionItemView,
  aTransactionView,
} from '@tests/support/factories/transaction-view.factory';
import { atCard, atReview, validCard } from '@tests/support/pay-flow.fixtures';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ApiClient } from '@/services/api/api-client.interface';
import { NetworkError } from '@/services/api/network.error';
import { RequestAbortedError } from '@/services/api/request-aborted.error';
import { TokenizationRejectedError } from '@/services/payments/tokenization-rejected.error';
import { TokenizationUnavailableError } from '@/services/payments/tokenization-unavailable.error';
import { REPLAY_ATTEMPTS, REPLAY_INTERVAL_MS } from '@/store/modules/payment/payment.constants';
import { bootTarget } from '@/store/resume/boot-target';
import { resumeTarget } from '@/store/resume/resume-target';

const FINAL_MESSAGE =
  'No pudimos completar el pago. Puedes intentarlo de nuevo sin riesgo de un doble cobro.';
const CONFLICT_MESSAGE =
  'Ya enviamos un pago con estos datos. Deja los datos como estaban para continuar.';

function reviewWith(api: Partial<ApiClient>) {
  return atReview({ deps: { api: fakeApi(api) } });
}

async function interrupted(api: Partial<ApiClient>) {
  const ctx = await reviewWith(api);
  ctx.store.commit('payment/SET_PAY_ATTEMPTED', true);
  return ctx;
}

describe('payment module', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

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
      confirming: false,
    });
  });

  it('mutations set each field and RESET restores the initial state', () => {
    const { store } = aStore();
    store.commit('payment/ADOPT_TRANSACTION', 't1');
    store.commit('payment/SET_REFERENCE', 'ref');
    store.commit('payment/SET_STATUS', 'PENDING');
    store.commit('payment/SET_POLLING', 'polling');
    store.commit('payment/SET_BUSY', 'paying');
    store.commit('payment/SET_ERROR', 'x');
    store.commit('payment/SET_CONFIRMING', true);
    store.commit('payment/SET_ACCEPTANCE', null);
    store.commit('payment/SET_TRANSACTION', null);
    expect(store.state.payment.transactionId).toBe('t1');
    expect(store.state.payment.busy).toBe('paying');
    expect(store.state.payment.confirming).toBe(true);
    store.commit('payment/RESET');
    expect(store.state.payment.transactionId).toBeNull();
    expect(store.state.payment.polling).toBe('idle');
    expect(store.state.payment.confirming).toBe(false);
  });

  it('ensureIdempotencyKey only creates a key when there is none', async () => {
    const { store } = aStore();
    await store.dispatch('payment/ensureIdempotencyKey');
    await store.dispatch('payment/ensureIdempotencyKey');
    expect(store.state.payment.idempotencyKey).toBe('id-1');
  });

  describe('tokenizeCard', () => {
    it('sends the card to the tokenizer, stores token and card meta, and drops the old idempotency key', async () => {
      const tokenize = vi
        .fn()
        .mockResolvedValue({ token: 'tok_test_1', brand: 'VISA', lastFour: '4242' });
      const { store, deps } = await atCard({ deps: { tokenizer: fakeTokenizer({ tokenize }) } });
      await store.dispatch('checkout/card/update', { ...validCard, holder: ' Laura Gómez ' });
      store.commit('payment/SET_IDEMPOTENCY_KEY', 'old');
      expect(await store.dispatch('payment/tokenizeCard')).toBe(true);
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

    it('keeps the existing token when the card form is empty after a reload', async () => {
      const { store, deps } = aStore();
      store.commit('payment/SET_CARD_TOKEN', 'tok_kept');
      expect(await store.dispatch('payment/tokenizeCard')).toBe(true);
      expect(deps.tokenizer.tokenize).not.toHaveBeenCalled();
      expect(store.state.payment.cardToken).toBe('tok_kept');
    });

    it('reuses the token on a second call in the same session', async () => {
      const { store, deps } = await atCard();
      await store.dispatch('checkout/card/update', validCard);
      expect(await store.dispatch('payment/tokenizeCard')).toBe(true);
      await store.dispatch('payment/ensureIdempotencyKey');
      const key = store.state.payment.idempotencyKey;
      expect(await store.dispatch('payment/tokenizeCard')).toBe(true);
      expect(deps.tokenizer.tokenize).toHaveBeenCalledTimes(1);
      expect(store.state.payment.idempotencyKey).toBe(key);
      expect(store.state.checkout.card.holder).toBe('Ana Pérez');
    });

    it('returns false without calling the tokenizer when the form is invalid', async () => {
      const { store, deps } = aStore();
      await store.dispatch('checkout/card/update', { number: '4242' });
      expect(await store.dispatch('payment/tokenizeCard')).toBe(false);
      expect(store.state.checkout.card.submitted).toBe(true);
      expect(deps.tokenizer.tokenize).not.toHaveBeenCalled();
    });

    it('shows a Spanish error and keeps the card when the gateway rejects', async () => {
      const tokenizer = fakeTokenizer({
        tokenize: vi.fn().mockRejectedValue(new TokenizationRejectedError(422)),
      });
      const { store } = await atCard({ deps: { tokenizer } });
      await store.dispatch('checkout/card/update', validCard);
      expect(await store.dispatch('payment/tokenizeCard')).toBe(false);
      expect(store.state.payment.error).toBe(
        'La pasarela de pago no aceptó la tarjeta. Revisa los datos.',
      );
      expect(store.state.payment.cardToken).toBeNull();
      expect(store.state.checkout.step).toBe('card');
      expect(store.state.payment.busy).toBeNull();
      expect(store.state.checkout.card.number).toBe('4242 4242 4242 4242');
    });

    it('reports a connection error when the gateway is unreachable or unavailable', async () => {
      for (const error of [new NetworkError(), new TokenizationUnavailableError()]) {
        const tokenizer = fakeTokenizer({ tokenize: vi.fn().mockRejectedValue(error) });
        const { store } = await atCard({ deps: { tokenizer } });
        await store.dispatch('checkout/card/update', validCard);
        expect(await store.dispatch('payment/tokenizeCard')).toBe(false);
        expect(store.state.payment.error).toBe(
          'No pudimos conectar con la pasarela de pago. Intenta de nuevo.',
        );
      }
    });
  });

  describe('discardCard', () => {
    it('clears the token, the card meta and the key', async () => {
      const { store } = await atReview();
      expect(await store.dispatch('payment/discardCard')).toBe(true);
      expect(store.state.payment.cardToken).toBeNull();
      expect(store.state.payment.idempotencyKey).toBeNull();
      expect(store.state.checkout.cardMeta).toBeNull();
    });
  });

  describe('pay', () => {
    it('fetches fresh acceptance tokens and posts the cart items with the delivery and the card', async () => {
      const calls: string[] = [];
      const getAcceptanceTokens = vi.fn().mockImplementation(async () => {
        calls.push('tokens');
        return {
          acceptanceToken: 'acc_fresh',
          acceptancePermalink: 'https://example.com/a',
          personalAuthToken: 'per_fresh',
          personalAuthPermalink: 'https://example.com/p',
        };
      });
      const createTransaction = vi.fn().mockImplementation(async () => {
        calls.push('create');
        return aTransactionView();
      });
      const { store } = await atReview({
        deps: { api: fakeApi({ getAcceptanceTokens, createTransaction }) },
        products: [aProduct(), aProduct({ id: 'p2', slug: 'bruma', name: 'Bruma' })],
        items: [
          { productId: 'p2', quantity: 1 },
          { productId: 'p1', quantity: 2 },
        ],
      });
      expect(store.getters['payment/canPay']).toBe(true);
      expect(await store.dispatch('payment/pay')).toBe('t1');
      expect(calls).toEqual(['tokens', 'create']);
      const [input, key] = createTransaction.mock.calls[0];
      expect(key).toBe('id-1');
      expect(input).toEqual({
        items: [
          { productId: 'p2', quantity: 1 },
          { productId: 'p1', quantity: 2 },
        ],
        customer: { email: 'ana@example.com', fullName: 'Ana Pérez', phone: '3001234567' },
        delivery: { cityCode: 'BOG', addressLine: 'Calle 1 # 2-3' },
        payment: {
          cardToken: 'tok_1',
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
      expect(store.state.checkout.step).toBe('review');
      expect(store.state.payment.busy).toBeNull();
      expect(store.state.payment.acceptance).toBeNull();
    });

    it('trims the customer and delivery data and sends the address detail when present', async () => {
      const createTransaction = vi.fn().mockResolvedValue(aTransactionView());
      const { store } = await reviewWith({ createTransaction });
      await store.dispatch('checkout/updateDelivery', {
        fullName: ' Laura Gómez ',
        email: ' Laura@Example.com ',
        phone: '+57 300 123 4567',
        addressLine: ' Calle 1 # 2-3 ',
        addressDetail: ' Apto 4 ',
      });
      await store.dispatch('payment/pay');
      const [input] = createTransaction.mock.calls[0];
      expect(input.customer).toEqual({
        email: 'laura@example.com',
        fullName: 'Laura Gómez',
        phone: '3001234567',
      });
      expect(input.delivery).toEqual({
        cityCode: 'BOG',
        addressLine: 'Calle 1 # 2-3',
        addressDetail: 'Apto 4',
      });
    });

    it('canPay needs a token, a key, a fresh quote, the card meta, the terms and a cart', async () => {
      const checks: [string, (store: Awaited<ReturnType<typeof atReview>>['store']) => unknown][] =
        [
          ['token', (store) => store.commit('payment/SET_CARD_TOKEN', null)],
          ['key', (store) => store.commit('payment/SET_IDEMPOTENCY_KEY', null)],
          ['meta', (store) => store.commit('checkout/SET_CARD_META', null)],
          ['terms', (store) => store.dispatch('checkout/setTerms', false)],
          ['cart', (store) => store.dispatch('cart/clear')],
          [
            'stale quote',
            (store) => store.dispatch('cart/setQuantity', { productId: 'p1', quantity: 1 }),
          ],
        ];
      for (const [name, breakIt] of checks) {
        const { store, deps } = await atReview();
        expect(store.getters['payment/canPay'], name).toBe(true);
        await breakIt(store);
        expect(store.getters['payment/canPay'], name).toBe(false);
        expect(await store.dispatch('payment/pay'), name).toBeNull();
        expect(deps.api.getAcceptanceTokens, name).not.toHaveBeenCalled();
      }
    });

    it('ignores a second dispatch while the first is still in flight', async () => {
      const createTransaction = vi.fn().mockResolvedValue(aTransactionView());
      const { store } = await reviewWith({ createTransaction });
      const first = store.dispatch('payment/pay');
      const second = store.dispatch('payment/pay');
      expect(await second).toBeNull();
      expect(await first).toBe('t1');
      expect(createTransaction).toHaveBeenCalledTimes(1);
    });

    it('posts the transaction without a cancellation signal', async () => {
      const createTransaction = vi.fn().mockResolvedValue(aTransactionView());
      const { store } = await reviewWith({ createTransaction });
      await store.dispatch('payment/pay');
      expect(createTransaction.mock.calls[0][2]?.signal).toBeUndefined();
    });

    it('with OUT_OF_STOCK adjusts the cart, quotes again with a new key and stays on the review', async () => {
      const createTransaction = vi
        .fn()
        .mockRejectedValue(anOutOfStockError([{ productId: 'p1', requested: 2, available: 1 }]));
      const { store, deps } = await reviewWith({ createTransaction });
      const quotes = vi.mocked(deps.api.quote).mock.calls.length;
      expect(await store.dispatch('payment/pay')).toBeNull();
      expect(store.state.cart.items).toEqual([{ productId: 'p1', quantity: 1 }]);
      expect(store.state.ui.pendingNotice).toBe('Ajustamos tu carrito: Aurora bajó a 1 copia.');
      expect(deps.api.quote).toHaveBeenCalledTimes(quotes + 1);
      expect(vi.mocked(deps.api.quote).mock.calls.at(-1)?.[0].items).toEqual([
        { productId: 'p1', quantity: 1 },
      ]);
      expect(store.state.payment.idempotencyKey).toBe('id-2');
      expect(store.state.checkout.step).toBe('review');
      expect(store.getters['payment/canPay']).toBe(true);
      expect(store.state.payment.payAttempted).toBe(false);
      expect(store.state.payment.busy).toBeNull();
      expect(store.state.checkout.cartEmptied).toBe(false);
    });

    it('with OUT_OF_STOCK that empties the cart sets cartEmptied', async () => {
      const createTransaction = vi
        .fn()
        .mockRejectedValue(anOutOfStockError([{ productId: 'p1', requested: 2, available: 0 }]));
      const { store } = await reviewWith({ createTransaction });
      await store.dispatch('payment/pay');
      expect(store.state.cart.items).toEqual([]);
      expect(store.state.checkout.cartEmptied).toBe(true);
      expect(store.state.checkout.step).toBe('review');
      expect(store.state.ui.pendingNotice).toBe('Ajustamos tu carrito: Aurora se agotó.');
    });

    it('with OUT_OF_STOCK and no detail queues the payment fallback notice', async () => {
      const createTransaction = vi.fn().mockRejectedValue(anApiError(409, 'OUT_OF_STOCK'));
      const { store } = await reviewWith({ createTransaction });
      await store.dispatch('payment/pay');
      expect(store.state.ui.pendingNotice).toBe(
        'Se agotaron las copias mientras pagabas. Revisa el stock.',
      );
    });

    it('with VALIDATION_ERROR goes back to the delivery step with the server messages and keeps the card', async () => {
      const createTransaction = vi.fn().mockRejectedValue(
        anApiError(400, 'VALIDATION_ERROR', {
          'customer.email': 'Correo inválido',
          'delivery.addressLine': 'Dirección muy corta',
        }),
      );
      const { store } = await reviewWith({ createTransaction });
      expect(await store.dispatch('payment/pay')).toBeNull();
      expect(store.state.checkout.step).toBe('delivery');
      expect(store.state.checkout.completed).toEqual({ delivery: false, card: true });
      expect(store.state.payment.cardToken).toBe('tok_1');
      expect(store.state.checkout.serverErrors).toEqual({
        email: 'Correo inválido',
        addressLine: 'Dirección muy corta',
      });
      expect(store.getters['checkout/visibleDeliveryErrors'].email).toBe('Correo inválido');
      await store.dispatch('checkout/updateDelivery', { email: 'otro@example.com' });
      expect(store.state.checkout.serverErrors).toEqual({ addressLine: 'Dirección muy corta' });
    });

    it('with VALIDATION_ERROR on unknown fields shows the message as a payment error', async () => {
      const createTransaction = vi
        .fn()
        .mockRejectedValue(anApiError(400, 'VALIDATION_ERROR', { 'payment.cardToken': 'x' }));
      const { store } = await reviewWith({ createTransaction });
      await store.dispatch('payment/pay');
      expect(store.state.payment.error).toBe('Hay datos inválidos');
      expect(store.state.checkout.step).toBe('review');
      expect(store.state.checkout.serverErrors).toEqual({});
    });

    it('with IDEMPOTENCY_CONFLICT keeps the key and asks for the original data without suggesting another card', async () => {
      const createTransaction = vi.fn().mockRejectedValue(anApiError(422, 'IDEMPOTENCY_CONFLICT'));
      const { store } = await reviewWith({ createTransaction });
      expect(await store.dispatch('payment/pay')).toBeNull();
      expect(store.state.payment.idempotencyKey).toBe('id-1');
      expect(store.state.checkout.step).toBe('review');
      expect(store.state.payment.error).toBe(
        'Ya enviamos un pago con estos datos. Deja los datos como estaban para continuar.',
      );
      expect(store.state.payment.error).not.toContain('tarjeta');
    });

    it('with a network error keeps the key so the retry is safe', async () => {
      const createTransaction = vi
        .fn()
        .mockRejectedValueOnce(new NetworkError())
        .mockResolvedValueOnce(aTransactionView());
      const { store } = await reviewWith({ createTransaction });
      expect(await store.dispatch('payment/pay')).toBeNull();
      expect(store.state.payment.error).toBe(FINAL_MESSAGE);
      expect(store.state.payment.idempotencyKey).toBe('id-1');
      expect(await store.dispatch('payment/pay')).toBe('t1');
      expect(createTransaction.mock.calls[1][1]).toBe('id-1');
    });

    it('with a throttled response shows the generic message and keeps the key', async () => {
      const createTransaction = vi
        .fn()
        .mockRejectedValue(anApiError(429, 'TOO_MANY', {}, 'Espera'));
      const { store } = await reviewWith({ createTransaction });
      await store.dispatch('payment/pay');
      expect(store.state.payment.error).toBe(FINAL_MESSAGE);
      expect(store.state.payment.idempotencyKey).toBe('id-1');
    });

    it('with a server error or failing acceptance tokens shows the generic message', async () => {
      const createTransaction = vi.fn().mockRejectedValue(anApiError(500, 'HTTP_500'));
      const getAcceptanceTokens = vi
        .fn()
        .mockRejectedValueOnce(new NetworkError())
        .mockResolvedValue({
          acceptanceToken: 'a',
          acceptancePermalink: 'x',
          personalAuthToken: 'p',
          personalAuthPermalink: 'y',
        });
      const { store } = await reviewWith({ createTransaction, getAcceptanceTokens });
      await store.dispatch('payment/pay');
      expect(createTransaction).not.toHaveBeenCalled();
      expect(store.state.payment.error).toBe(FINAL_MESSAGE);
      await store.dispatch('payment/pay');
      expect(store.state.payment.error).toBe(FINAL_MESSAGE);
      expect(store.state.payment.idempotencyKey).toBe('id-1');
    });

    it('payAttempted is cleared only on answers decided before a transaction can exist for the key', async () => {
      const cases: [unknown, boolean][] = [
        [new NetworkError(), true],
        [anApiError(502, 'GATEWAY_UNAVAILABLE'), true],
        [anApiError(500, 'HTTP_500'), true],
        [new Error('boom'), true],
        [anApiError(409, 'OUT_OF_STOCK'), false],
        [anApiError(400, 'VALIDATION_ERROR', { 'customer.email': 'Correo inválido' }), false],
        [anApiError(422, 'IDEMPOTENCY_CONFLICT'), true],
        [anApiError(404, 'NOT_FOUND'), false],
        [anApiError(429, 'RATE_LIMITED'), true],
        [anApiError(409, 'CONFLICT'), true],
        [anApiError(403, 'FORBIDDEN'), true],
        [anApiError(413, 'PAYLOAD_TOO_LARGE'), true],
        [anApiError(401, 'UNAUTHORIZED'), true],
        [anApiError(422, 'PAYMENT_REJECTED'), true],
        [anApiError(404, 'HTTP_404'), true],
        [anApiError(400, 'HTTP_400'), true],
        [anApiError(418, 'HTTP_418'), true],
      ];
      for (const [error, kept] of cases) {
        const during: boolean[] = [];
        let read: () => boolean = () => false;
        const createTransaction = vi.fn().mockImplementation(async () => {
          during.push(read());
          throw error;
        });
        const { store } = await reviewWith({ createTransaction });
        read = () => store.state.payment.payAttempted;
        expect(store.state.payment.payAttempted).toBe(false);
        await store.dispatch('payment/pay');
        const label = (error as { code?: string }).code ?? String(error);
        expect(during, label).toEqual([true]);
        expect(store.state.payment.payAttempted, label).toBe(kept);
      }
    });

    it('leaves payAttempted alone when the acceptance tokens fail', async () => {
      const getAcceptanceTokens = vi.fn().mockRejectedValue(new NetworkError());
      const { store, deps } = await reviewWith({ getAcceptanceTokens });
      await store.dispatch('payment/pay');
      expect(deps.api.createTransaction).not.toHaveBeenCalled();
      expect(store.state.payment.payAttempted).toBe(false);
    });

    it('clears payAttempted once the transaction comes back', async () => {
      const during: boolean[] = [];
      let read: () => boolean = () => false;
      const createTransaction = vi.fn().mockImplementation(async () => {
        during.push(read());
        return aTransactionView();
      });
      const { store } = await reviewWith({ createTransaction });
      read = () => store.state.payment.payAttempted;
      expect(await store.dispatch('payment/pay')).toBe('t1');
      expect(during).toEqual([true]);
      expect(store.state.payment.payAttempted).toBe(false);
    });

    it('never leaks card data into errors', async () => {
      const createTransaction = vi.fn().mockRejectedValue(new Error('4242424242424242'));
      const { store } = await reviewWith({ createTransaction });
      await store.dispatch('payment/pay');
      expect(JSON.stringify(store.state.payment)).not.toContain('4242424242424242');
    });

    it('is refused while a replay is confirming the previous attempt', async () => {
      const createTransaction = vi.fn().mockReturnValue(new Promise(() => undefined));
      const { store } = await interrupted({ createTransaction });
      void store.dispatch('payment/replayUntilSettled');
      await vi.waitFor(() => expect(createTransaction).toHaveBeenCalledTimes(1));
      expect(store.state.payment.confirming).toBe(true);
      expect(await store.dispatch('payment/pay')).toBeNull();
      expect(createTransaction).toHaveBeenCalledTimes(1);
    });
  });
  describe('polling and loading', () => {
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
      store.commit('payment/ADOPT_TRANSACTION', 't1');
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

    it('a poll that ends by itself releases its controller, so a later stop aborts nothing', async () => {
      const signals: AbortSignal[] = [];
      const getTransaction = vi
        .fn()
        .mockImplementation(async (_id: string, options?: { signal?: AbortSignal }) => {
          signals.push(options?.signal as AbortSignal);
          return aTransactionView({ status: 'DECLINED' });
        });
      const { store } = aStore({ api: fakeApi({ getTransaction }) });
      await store.dispatch('payment/pollTransaction', 't1');
      expect(store.state.payment.polling).toBe('idle');
      await store.dispatch('payment/stopPolling');
      expect(signals).toHaveLength(1);
      expect(signals[0].aborted).toBe(false);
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
      store.commit('payment/ADOPT_TRANSACTION', 't1');
      const done = store.dispatch('payment/pollTransaction', 't1');
      await store.dispatch('payment/stopPolling');
      resolve(aTransactionView({ status: 'APPROVED' }));
      await done;
      expect(store.state.payment.status).toBeNull();
      expect(store.state.payment.transaction).toBeNull();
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

    it('loadTransaction reads the current order once', async () => {
      const api = fakeApi({
        getTransaction: vi.fn().mockResolvedValue(aTransactionView({ status: 'DECLINED' })),
      });
      const { store } = aStore({ api });
      store.commit('payment/ADOPT_TRANSACTION', 't1');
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
      store.commit('payment/ADOPT_TRANSACTION', 't1');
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
      store.commit('payment/ADOPT_TRANSACTION', 't1');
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
      store.commit('payment/ADOPT_TRANSACTION', 't1');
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
      expect(store.state.payment.providerName).toBe('Acquirer');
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

  describe('settling only the transaction in progress', () => {
    it('a final status of the current transaction clears the token, the key, the card and the quote but keeps the delivery and the order', async () => {
      const createTransaction = vi.fn().mockResolvedValue(aTransactionView({ status: 'PENDING' }));
      const getTransaction = vi.fn().mockResolvedValue(aTransactionView({ status: 'DECLINED' }));
      const { store } = await reviewWith({ createTransaction, getTransaction });
      expect(await store.dispatch('payment/pay')).toBe('t1');
      expect(store.state.payment.cardToken).toBe('tok_1');
      expect(store.state.payment.idempotencyKey).toBe('id-1');
      await store.dispatch('payment/pollTransaction', 't1');
      const { payment, checkout } = store.state;
      expect(payment.cardToken).toBeNull();
      expect(payment.idempotencyKey).toBeNull();
      expect(payment.payAttempted).toBe(false);
      expect(checkout.cardMeta).toBeNull();
      expect(checkout.quote).toBeNull();
      expect(checkout.quotedFor).toBeNull();
      expect(checkout.acceptedTerms).toBe(false);
      expect(checkout.completed).toEqual({ delivery: true, card: false });
      expect(checkout.step).toBe('card');
      expect(checkout.delivery.email).toBe('ana@example.com');
      expect(payment.transactionId).toBe('t1');
      expect(payment.status).toBe('DECLINED');
      expect(payment.transaction?.id).toBe('t1');
    });

    it('APPROVED for the current transaction clears the cart and DECLINED keeps it', async () => {
      for (const [status, items] of [
        ['APPROVED', []],
        ['DECLINED', [{ productId: 'p1', quantity: 2 }]],
      ] as const) {
        const createTransaction = vi.fn().mockResolvedValue(aTransactionView({ status }));
        const { store } = await reviewWith({ createTransaction });
        await store.dispatch('payment/pay');
        expect(store.state.cart.items, status).toEqual(items);
      }
    });

    it('an approval for another id does not clear the cart', async () => {
      const getTransaction = vi
        .fn()
        .mockResolvedValue(aTransactionView({ id: 'old', status: 'APPROVED' }));
      const { store } = await reviewWith({ getTransaction });
      await store.dispatch('payment/loadTransaction', { id: 'old' });
      expect(store.state.cart.items).toEqual([{ productId: 'p1', quantity: 2 }]);
    });

    it('loading an old order with a different id never clears the key or the token of the purchase in progress', async () => {
      const getTransaction = vi
        .fn()
        .mockResolvedValue(
          aTransactionView({ id: 'old', reference: 'PC-0000', status: 'DECLINED' }),
        );
      const { store } = await reviewWith({ getTransaction });
      await store.dispatch('payment/loadTransaction', { id: 'old' });
      const { payment, checkout } = store.state;
      expect(payment.cardToken).toBe('tok_1');
      expect(payment.idempotencyKey).toBe('id-1');
      expect(payment.transactionId).toBeNull();
      expect(payment.reference).toBeNull();
      expect(payment.status).toBeNull();
      expect(payment.transaction?.id).toBe('old');
      expect(checkout.cardMeta?.last4).toBe('4242');
      expect(checkout.step).toBe('review');
      expect(store.getters['payment/canPay']).toBe(true);
    });

    it('polling an old order keeps the transaction in progress', async () => {
      const getTransaction = vi
        .fn()
        .mockResolvedValue(aTransactionView({ id: 'old', status: 'APPROVED' }));
      const { store } = await reviewWith({ getTransaction });
      store.commit('payment/ADOPT_TRANSACTION', 't2');
      store.commit('payment/SET_STATUS', 'PENDING');
      await store.dispatch('payment/pollTransaction', 'old');
      expect(store.state.payment.transactionId).toBe('t2');
      expect(store.state.payment.status).toBe('PENDING');
      expect(store.state.payment.idempotencyKey).toBe('id-1');
      expect(store.state.cart.items).toHaveLength(1);
      expect(resumeTarget(store.state)).toEqual({ name: 'order', params: { id: 't2' } });
    });

    it('after an approved order the next purchase starts on the card step with a new token and a new key, and a reload from / does not redirect', async () => {
      const storage = memoryStorage();
      const tokenize = vi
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
      const { store } = await atReview({
        deps: {
          api: fakeApi({ createTransaction }),
          storage,
          tokenizer: fakeTokenizer({ tokenize }),
        },
      });
      expect(await store.dispatch('payment/pay')).toBe('t1');
      expect(store.state.cart.items).toEqual([]);

      const reloaded = aStore({ storage });
      expect(reloaded.store.state.payment.transactionId).toBe('t1');
      expect(bootTarget(reloaded.store.state, 'collection')).toBeNull();

      await store.dispatch('cart/add', { productId: 'p1', quantity: 1 });
      expect(store.state.checkout.step).toBe('card');
      expect(store.getters['checkout/canOpen']('review')).toBe(false);
      expect(await store.dispatch('checkout/reviewOrder')).toBe(false);
      expect(store.state.checkout.termsTouched).toBe(true);
      await store.dispatch('checkout/setTerms', true);
      await store.dispatch('checkout/card/update', validCard);
      expect(await store.dispatch('checkout/reviewOrder')).toBe(true);
      expect(await store.dispatch('payment/pay')).toBe('t2');
      const [first, second] = createTransaction.mock.calls;
      expect(first[0].payment.cardToken).toBe('tok_test_1');
      expect(first[1]).toBe('id-1');
      expect(second[0].payment.cardToken).toBe('tok_test_2');
      expect(second[0].items).toEqual([{ productId: 'p1', quantity: 1 }]);
      expect(second[1]).toBe('id-2');
    });
  });

  describe('settling each transaction once', () => {
    it('ADOPT_TRANSACTION replaces the previous id, reference and status at once', () => {
      const { store } = aStore();
      store.commit('payment/ADOPT_TRANSACTION', 't1');
      store.commit('payment/SET_REFERENCE', 'PC-0001');
      store.commit('payment/SET_STATUS', 'APPROVED');
      store.commit('payment/ADOPT_TRANSACTION', 't2');
      expect(store.state.payment.transactionId).toBe('t2');
      expect(store.state.payment.reference).toBeNull();
      expect(store.state.payment.status).toBeNull();
    });

    it('reopening the previous approved order keeps the next purchase in progress', async () => {
      const tokenize = vi
        .fn()
        .mockResolvedValueOnce({ token: 'tok_1', brand: 'VISA', lastFour: '4242' })
        .mockResolvedValueOnce({ token: 'tok_2', brand: 'VISA', lastFour: '4242' });
      const createTransaction = vi
        .fn()
        .mockResolvedValueOnce(aTransactionView({ status: 'APPROVED' }))
        .mockRejectedValueOnce(new NetworkError());
      const getTransaction = vi.fn().mockResolvedValue(aTransactionView({ status: 'APPROVED' }));
      const { store } = await atReview({
        deps: {
          api: fakeApi({ createTransaction, getTransaction }),
          tokenizer: fakeTokenizer({ tokenize }),
        },
      });
      expect(await store.dispatch('payment/pay')).toBe('t1');
      expect(store.state.cart.items).toEqual([]);
      await store.dispatch('cart/add', { productId: 'p1', quantity: 1 });
      await store.dispatch('checkout/setTerms', true);
      await store.dispatch('checkout/card/update', validCard);
      expect(await store.dispatch('checkout/reviewOrder')).toBe(true);
      expect(store.state.payment.idempotencyKey).toBe('id-2');
      expect(await store.dispatch('payment/pay')).toBeNull();
      expect(store.state.payment.payAttempted).toBe(true);
      await store.dispatch('payment/loadTransaction', { id: 't1' });
      expect(store.state.payment.transaction?.id).toBe('t1');
      expect(store.state.payment.payAttempted).toBe(true);
      expect(store.state.payment.idempotencyKey).toBe('id-2');
      expect(store.state.payment.cardToken).toBe('tok_2');
      expect(store.state.cart.items).toEqual([{ productId: 'p1', quantity: 1 }]);
      expect(store.getters['payment/canReplay']).toBe(true);
    });

    it('reloading a settled current order leaves a later token, key and cart alone', async () => {
      const createTransaction = vi.fn().mockResolvedValue(aTransactionView({ status: 'APPROVED' }));
      const getTransaction = vi.fn().mockResolvedValue(aTransactionView({ status: 'APPROVED' }));
      const { store } = await reviewWith({ createTransaction, getTransaction });
      expect(await store.dispatch('payment/pay')).toBe('t1');
      store.commit('payment/SET_CARD_TOKEN', 'tok_2');
      store.commit('payment/SET_IDEMPOTENCY_KEY', 'k2');
      store.commit('cart/SET_ITEMS', [{ productId: 'p1', quantity: 1 }]);
      await store.dispatch('payment/loadTransaction', { id: 't1' });
      await store.dispatch('payment/pollTransaction', 't1');
      expect(store.state.payment.transactionId).toBe('t1');
      expect(store.state.payment.cardToken).toBe('tok_2');
      expect(store.state.payment.idempotencyKey).toBe('k2');
      expect(store.state.cart.items).toEqual([{ productId: 'p1', quantity: 1 }]);
    });

    it('a new key for the next purchase releases a settled transaction but never one in progress', async () => {
      const { store } = aStore();
      store.commit('payment/ADOPT_TRANSACTION', 't1');
      store.commit('payment/SET_REFERENCE', 'PC-0001');
      store.commit('payment/SET_STATUS', 'APPROVED');
      await store.dispatch('payment/ensureIdempotencyKey');
      expect(store.state.payment.idempotencyKey).toBe('id-1');
      expect(store.state.payment.transactionId).toBeNull();
      expect(store.state.payment.reference).toBeNull();
      expect(store.state.payment.status).toBeNull();

      store.commit('payment/SET_IDEMPOTENCY_KEY', null);
      store.commit('payment/ADOPT_TRANSACTION', 't2');
      store.commit('payment/SET_STATUS', 'PENDING');
      await store.dispatch('payment/ensureIdempotencyKey');
      expect(store.state.payment.idempotencyKey).toBe('id-2');
      expect(store.state.payment.transactionId).toBe('t2');
      expect(store.state.payment.status).toBe('PENDING');
    });
  });

  describe('an old order shown over the current one', () => {
    it('cannot retry or reset while the current transaction is still pending', async () => {
      const createTransaction = vi
        .fn()
        .mockResolvedValue(aTransactionView({ id: 't2', status: 'PENDING' }));
      const getTransaction = vi
        .fn()
        .mockResolvedValue(aTransactionView({ id: 'old', status: 'DECLINED' }));
      const { store } = await reviewWith({ createTransaction, getTransaction });
      expect(await store.dispatch('payment/pay')).toBe('t2');
      await store.dispatch('payment/loadTransaction', { id: 'old' });
      expect(await store.dispatch('payment/retryWithNewCard')).toBe(false);
      expect(await store.dispatch('checkout/resetFlow')).toBe(false);
      const { payment } = store.state;
      expect(payment.transactionId).toBe('t2');
      expect(payment.status).toBe('PENDING');
      expect(payment.idempotencyKey).toBe('id-1');
      expect(payment.cardToken).toBe('tok_1');
      expect(resumeTarget(store.state)).toEqual({ name: 'order', params: { id: 't2' } });
    });

    it('still retries and resets once the current transaction is final', async () => {
      for (const action of ['payment/retryWithNewCard', 'checkout/resetFlow'] as const) {
        const createTransaction = vi
          .fn()
          .mockResolvedValue(aTransactionView({ id: 't2', status: 'DECLINED' }));
        const { store } = await reviewWith({ createTransaction });
        expect(await store.dispatch('payment/pay')).toBe('t2');
        expect(await store.dispatch(action), action).toBe(true);
        expect(store.state.payment.transactionId, action).toBeNull();
      }
    });
  });

  describe('an unanswered payment attempt', () => {
    it('refuses delivery edits, so the replay keeps the original data and a conflict keeps the attempt', async () => {
      const createTransaction = vi
        .fn()
        .mockRejectedValueOnce(new NetworkError())
        .mockRejectedValueOnce(anApiError(422, 'IDEMPOTENCY_CONFLICT'));
      const { store } = await reviewWith({ createTransaction });
      expect(await store.dispatch('payment/pay')).toBeNull();
      expect(store.state.payment.payAttempted).toBe(true);
      expect(await store.dispatch('checkout/editStep', 'delivery')).toBe(false);
      await store.dispatch('checkout/updateDelivery', { cityCode: 'MDE' });
      expect(store.state.checkout.delivery.cityCode).toBe('BOG');
      expect(store.state.checkout.completed.delivery).toBe(true);
      expect(store.state.checkout.step).toBe('review');
      await store.dispatch('payment/pay');
      const [first, second] = createTransaction.mock.calls;
      expect(second[1]).toBe(first[1]);
      expect(second[0]).toEqual(first[0]);
      expect(store.state.payment.payAttempted).toBe(true);
      expect(store.state.payment.idempotencyKey).toBe('id-1');
      expect(store.state.payment.error).toBe(CONFLICT_MESSAGE);
      expect(await store.dispatch('checkout/editStep', 'card')).toBe(false);
      expect(store.state.payment.cardToken).toBe('tok_1');
      expect(store.state.payment.idempotencyKey).toBe('id-1');
    });

    it('blocks a new card, a discard, a retry and a new key', async () => {
      const { store, deps } = await reviewWith({});
      store.commit('payment/ADOPT_TRANSACTION', 't1');
      store.commit('payment/SET_STATUS', 'DECLINED');
      store.commit('payment/SET_PAY_ATTEMPTED', true);
      await store.dispatch('checkout/card/update', validCard);
      expect(await store.dispatch('payment/tokenizeCard')).toBe(false);
      expect(deps.tokenizer.tokenize).toHaveBeenCalledTimes(1);
      expect(await store.dispatch('payment/discardCard')).toBe(false);
      expect(await store.dispatch('payment/retryWithNewCard')).toBe(false);
      expect(store.state.payment.cardToken).toBe('tok_1');
      expect(store.state.payment.transactionId).toBe('t1');
      expect(store.state.checkout.cardMeta?.last4).toBe('4242');
      expect(store.state.checkout.step).toBe('review');
      store.commit('payment/SET_IDEMPOTENCY_KEY', null);
      await store.dispatch('payment/ensureIdempotencyKey');
      expect(store.state.payment.idempotencyKey).toBeNull();
    });
  });

  describe('replayUntilSettled', () => {
    it('uses ten attempts every three seconds', () => {
      expect(REPLAY_ATTEMPTS).toBe(10);
      expect(REPLAY_INTERVAL_MS).toBe(3000);
    });

    it('replays with the stored key and fresh acceptance tokens and resolves to the id', async () => {
      const confirming: boolean[] = [];
      let read: () => boolean = () => false;
      const createTransaction = vi.fn().mockImplementation(async () => {
        confirming.push(read());
        return aTransactionView();
      });
      const { store, deps } = await interrupted({ createTransaction });
      read = () => store.state.payment.confirming;
      const quotes = vi.mocked(deps.api.quote).mock.calls.length;
      expect(await store.dispatch('payment/replayUntilSettled')).toBe('t1');
      expect(confirming).toEqual([true]);
      expect(store.state.payment.confirming).toBe(false);
      const [input, key] = createTransaction.mock.calls[0];
      expect(key).toBe('id-1');
      expect(input.payment.acceptanceToken).toBe('acc');
      expect(input.items).toEqual([{ productId: 'p1', quantity: 2 }]);
      expect(deps.api.quote).toHaveBeenCalledTimes(quotes);
      expect(store.state.payment.payAttempted).toBe(false);
      expect(store.state.payment.transactionId).toBe('t1');
    });

    it('retries every three seconds with the same key and resolves as soon as the server answers', async () => {
      vi.useFakeTimers();
      const createTransaction = vi
        .fn()
        .mockRejectedValueOnce(new NetworkError())
        .mockRejectedValueOnce(anApiError(502, 'GATEWAY_UNAVAILABLE'))
        .mockResolvedValueOnce(aTransactionView({ status: 'DECLINED' }));
      const { store } = await interrupted({ createTransaction });
      const done = store.dispatch('payment/replayUntilSettled');
      await vi.advanceTimersByTimeAsync(0);
      expect(createTransaction).toHaveBeenCalledTimes(1);
      expect(store.state.payment.payAttempted).toBe(true);
      await vi.advanceTimersByTimeAsync(2999);
      expect(createTransaction).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(1);
      expect(createTransaction).toHaveBeenCalledTimes(2);
      await vi.advanceTimersByTimeAsync(3000);
      expect(await done).toBe('t1');
      expect(createTransaction).toHaveBeenCalledTimes(3);
      expect(createTransaction.mock.calls.map((call) => call[1])).toEqual(['id-1', 'id-1', 'id-1']);
      expect(store.state.payment.status).toBe('DECLINED');
    });

    it('a failed replay keeps payAttempted and the key and resolves null after the last attempt', async () => {
      vi.useFakeTimers();
      const createTransaction = vi.fn().mockRejectedValue(new NetworkError());
      const { store } = await interrupted({ createTransaction });
      const done = store.dispatch('payment/replayUntilSettled');
      await vi.advanceTimersByTimeAsync(REPLAY_ATTEMPTS * REPLAY_INTERVAL_MS);
      expect(await done).toBeNull();
      expect(createTransaction).toHaveBeenCalledTimes(REPLAY_ATTEMPTS);
      expect(store.state.payment.payAttempted).toBe(true);
      expect(store.state.payment.idempotencyKey).toBe('id-1');
      expect(store.state.payment.cardToken).toBe('tok_1');
      expect(store.state.payment.error).toBe(FINAL_MESSAGE);
      expect(store.state.payment.confirming).toBe(false);
      await vi.advanceTimersByTimeAsync(60_000);
      expect(createTransaction).toHaveBeenCalledTimes(REPLAY_ATTEMPTS);
    });

    it('keeps payAttempted when only the acceptance tokens fail', async () => {
      vi.useFakeTimers();
      const getAcceptanceTokens = vi.fn().mockRejectedValue(new NetworkError());
      const { store, deps } = await interrupted({ getAcceptanceTokens });
      const done = store.dispatch('payment/replayUntilSettled');
      await vi.advanceTimersByTimeAsync(REPLAY_ATTEMPTS * REPLAY_INTERVAL_MS);
      expect(await done).toBeNull();
      expect(deps.api.createTransaction).not.toHaveBeenCalled();
      expect(store.state.payment.payAttempted).toBe(true);
    });

    it('a throttled replay is not an answer: it waits and retries with the same key', async () => {
      vi.useFakeTimers();
      const createTransaction = vi
        .fn()
        .mockRejectedValueOnce(anApiError(429, 'RATE_LIMITED'))
        .mockRejectedValueOnce(anApiError(403, 'HTTP_403'))
        .mockResolvedValueOnce(aTransactionView({ status: 'PENDING' }));
      const { store } = await interrupted({ createTransaction });
      const done = store.dispatch('payment/replayUntilSettled');
      await vi.advanceTimersByTimeAsync(0);
      expect(createTransaction).toHaveBeenCalledTimes(1);
      expect(store.state.payment.payAttempted).toBe(true);
      expect(store.state.payment.confirming).toBe(true);
      await vi.advanceTimersByTimeAsync(REPLAY_INTERVAL_MS);
      expect(createTransaction).toHaveBeenCalledTimes(2);
      expect(store.state.payment.payAttempted).toBe(true);
      await vi.advanceTimersByTimeAsync(REPLAY_INTERVAL_MS);
      expect(await done).toBe('t1');
      expect(createTransaction.mock.calls.map((call) => call[1])).toEqual(['id-1', 'id-1', 'id-1']);
      expect(store.state.payment.idempotencyKey).toBe('id-1');
    });

    it('a clear 4xx stops at once and clears payAttempted', async () => {
      const createTransaction = vi.fn().mockRejectedValue(anApiError(404, 'NOT_FOUND'));
      const { store } = await interrupted({ createTransaction });
      expect(await store.dispatch('payment/replayUntilSettled')).toBeNull();
      expect(createTransaction).toHaveBeenCalledTimes(1);
      expect(store.state.payment.payAttempted).toBe(false);
      expect(store.state.payment.error).toBe(FINAL_MESSAGE);
      expect(store.state.payment.confirming).toBe(false);
    });

    it('a conflict stops at once and keeps payAttempted, the key and the conflict message', async () => {
      const createTransaction = vi.fn().mockRejectedValue(anApiError(422, 'IDEMPOTENCY_CONFLICT'));
      const { store } = await interrupted({ createTransaction });
      expect(await store.dispatch('payment/replayUntilSettled')).toBeNull();
      expect(createTransaction).toHaveBeenCalledTimes(1);
      expect(createTransaction.mock.calls[0][1]).toBe('id-1');
      expect(store.state.payment.payAttempted).toBe(true);
      expect(store.state.payment.idempotencyKey).toBe('id-1');
      expect(store.state.payment.error).toBe(CONFLICT_MESSAGE);
      expect(store.state.payment.confirming).toBe(false);
    });

    it('an OUT_OF_STOCK replay adjusts the cart like pay does', async () => {
      const createTransaction = vi
        .fn()
        .mockRejectedValue(anOutOfStockError([{ productId: 'p1', requested: 2, available: 1 }]));
      const { store } = await interrupted({ createTransaction });
      expect(await store.dispatch('payment/replayUntilSettled')).toBeNull();
      expect(store.state.cart.items).toEqual([{ productId: 'p1', quantity: 1 }]);
      expect(store.state.payment.payAttempted).toBe(false);
      expect(store.state.payment.idempotencyKey).toBe('id-2');
    });

    it('does nothing without an unanswered attempt or while one is running', async () => {
      const createTransaction = vi.fn().mockReturnValue(new Promise(() => undefined));
      const { store } = await reviewWith({ createTransaction });
      expect(await store.dispatch('payment/replayUntilSettled')).toBeNull();
      expect(createTransaction).not.toHaveBeenCalled();
      store.commit('payment/SET_PAY_ATTEMPTED', true);
      void store.dispatch('payment/replayUntilSettled');
      await vi.waitFor(() => expect(createTransaction).toHaveBeenCalledTimes(1));
      expect(await store.dispatch('payment/replayUntilSettled')).toBeNull();
      expect(createTransaction).toHaveBeenCalledTimes(1);
    });

    it('does nothing with an empty cart', async () => {
      const { store, deps } = await interrupted({});
      await store.dispatch('cart/clear');
      expect(await store.dispatch('payment/replayUntilSettled')).toBeNull();
      expect(deps.api.getAcceptanceTokens).not.toHaveBeenCalled();
    });
  });

  describe('retry and reset', () => {
    it('retryWithNewCard clears the card token, key and transaction, keeps the terms links, the delivery and the cart, and opens the card step', async () => {
      const { store } = await atReview();
      await store.dispatch('payment/loadAcceptanceLinks');
      store.commit('payment/ADOPT_TRANSACTION', 't1');
      store.commit('payment/SET_REFERENCE', 'PC');
      store.commit('payment/SET_STATUS', 'DECLINED');
      store.commit('payment/SET_TRANSACTION', aTransactionView());
      store.commit('payment/SET_ERROR', 'x');
      store.commit('payment/SET_POLLING', 'timeout');
      expect(await store.dispatch('payment/retryWithNewCard')).toBe(true);
      const { payment, checkout } = store.state;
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
      expect(checkout.acceptedTerms).toBe(false);
      expect(checkout.step).toBe('card');
      expect(checkout.completed).toEqual({ delivery: true, card: false });
      expect(checkout.delivery.email).toBe('ana@example.com');
      expect(checkout.card.holder).toBe('');
      expect(store.state.cart.items).toEqual([{ productId: 'p1', quantity: 2 }]);
    });

    it('reset clears the payment state', async () => {
      const { store } = aStore();
      store.commit('payment/ADOPT_TRANSACTION', 't1');
      store.commit('payment/SET_POLLING', 'polling');
      await store.dispatch('payment/reset');
      expect(store.state.payment.transactionId).toBeNull();
      expect(store.state.payment.polling).toBe('idle');
    });
  });

  describe('transactionFor', () => {
    it('gives the loaded transaction only for its own id', () => {
      const { store } = aStore();
      expect(store.getters['payment/transactionFor']('t1')).toBeNull();
      const transaction = aTransactionView({ id: 't1' });
      store.commit('payment/SET_TRANSACTION', transaction);
      expect(store.getters['payment/transactionFor']('t1')).toEqual(transaction);
      expect(store.getters['payment/transactionFor']('t2')).toBeNull();
    });
  });
});
