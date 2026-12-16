import { fakeApi } from '@tests/support/factories/api.fake';
import { anApiError } from '@tests/support/factories/api-error.factory';
import { aStore } from '@tests/support/factories/store.factory';
import {
  aTransactionItemView,
  aTransactionView,
} from '@tests/support/factories/transaction-view.factory';
import { renderWithStore } from '@tests/support/render';
import { flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RequestAbortedError } from '@/services/api/request-aborted.error';
import OrderView from '@/views/OrderView.vue';

function buttonByText(
  wrapper: {
    findAll: (s: string) => { text: () => string; trigger: (e: string) => Promise<void> }[];
  },
  text: string,
) {
  const found = wrapper.findAll('button').find((item) => item.text() === text);
  if (!found) throw new Error(`missing button ${text}`);
  return found;
}

describe('OrderView', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders the summary from the transaction alone', async () => {
    const transaction = aTransactionView({
      status: 'APPROVED',
      items: [aTransactionItemView({ assignedCopies: [24, 25], quantity: 2 })],
    });
    const getTransaction = vi.fn().mockResolvedValue(transaction);
    const { store } = aStore({ api: fakeApi({ getTransaction }) });
    const { wrapper } = await renderWithStore(OrderView, { store, route: '/pedidos/t1' });
    await flushPromises();
    const summary = wrapper.get('[data-testid="order-summary"]');
    expect(summary.text()).toContain('Tu pedido');
    expect(summary.text()).toContain('copias #24 y #25');
    expect(summary.text()).toContain('Total');
    expect(wrapper.get('[data-testid="order-result"]').classes()).toContain('md:col-span-2');
    expect(wrapper.get('main').classes()).toContain('pb-8');
    expect(wrapper.get('main').classes()).not.toContain('pb-40');
  });

  it.each(['DECLINED', 'VOIDED', 'ERROR', 'EXPIRED'] as const)(
    'leaves out the order summary when the order is %s',
    async (status) => {
      const getTransaction = vi.fn().mockResolvedValue(aTransactionView({ status }));
      const { store } = aStore({ api: fakeApi({ getTransaction }) });
      const { wrapper } = await renderWithStore(OrderView, { store, route: '/pedidos/t1' });
      await flushPromises();
      expect(wrapper.find('[data-testid="order-summary"]').exists()).toBe(false);
      const result = wrapper.get('[data-testid="order-result"]');
      expect(result.classes()).toContain('md:col-span-3');
      expect(result.classes()).toContain('md:max-w-2xl');
    },
  );

  it('loads the order once and does not poll a final status', async () => {
    const getTransaction = vi.fn().mockResolvedValue(aTransactionView({ status: 'DECLINED' }));
    const { store } = aStore({ api: fakeApi({ getTransaction }) });
    const { wrapper } = await renderWithStore(OrderView, { store, route: '/pedidos/t1' });
    await vi.advanceTimersByTimeAsync(10000);
    expect(getTransaction).toHaveBeenCalledTimes(1);
    expect(wrapper.text()).toContain('Pago rechazado');
  });

  it('polls a pending order until it is approved', async () => {
    const getTransaction = vi
      .fn()
      .mockResolvedValueOnce(aTransactionView({ status: 'PENDING' }))
      .mockResolvedValueOnce(aTransactionView({ status: 'PENDING' }))
      .mockResolvedValue(
        aTransactionView({
          status: 'APPROVED',
          items: [aTransactionItemView({ assignedCopies: [4] })],
        }),
      );
    const { store } = aStore({ api: fakeApi({ getTransaction }) });
    const { wrapper } = await renderWithStore(OrderView, { store, route: '/pedidos/t1' });
    expect(wrapper.text()).toContain('Procesando tu pago');
    await vi.advanceTimersByTimeAsync(2000);
    await flushPromises();
    expect(wrapper.text()).toContain('¡Pago aprobado!');
    const calls = getTransaction.mock.calls.length;
    await vi.advanceTimersByTimeAsync(10000);
    expect(getTransaction).toHaveBeenCalledTimes(calls);
  });

  it('stops polling when it unmounts', async () => {
    const getTransaction = vi.fn().mockResolvedValue(aTransactionView({ status: 'PENDING' }));
    const { store } = aStore({ api: fakeApi({ getTransaction }) });
    const { wrapper } = await renderWithStore(OrderView, { store, route: '/pedidos/t1' });
    await vi.advanceTimersByTimeAsync(2000);
    wrapper.unmount();
    const calls = getTransaction.mock.calls.length;
    await vi.advanceTimersByTimeAsync(20000);
    expect(getTransaction).toHaveBeenCalledTimes(calls);
  });

  it('reloads when the route id changes', async () => {
    const getTransaction = vi
      .fn()
      .mockImplementation(async (id: string) => aTransactionView({ id, status: 'DECLINED' }));
    const { store } = aStore({ api: fakeApi({ getTransaction }) });
    const { wrapper, router } = await renderWithStore(OrderView, { store, route: '/pedidos/t1' });
    await router.push('/pedidos/t2');
    await flushPromises();
    expect(getTransaction).toHaveBeenLastCalledWith('t2', { signal: expect.any(AbortSignal) });
    expect(store.state.payment.transaction?.id).toBe('t2');
    expect(wrapper.text()).toContain('Pago rechazado');
  });

  it('shows a loaded final status after an earlier network error', async () => {
    const getTransaction = vi
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockImplementation(async (id: string) => aTransactionView({ id, status: 'DECLINED' }));
    const { store } = aStore({ api: fakeApi({ getTransaction }) });
    const { wrapper, router } = await renderWithStore(OrderView, { store, route: '/pedidos/t1' });
    expect(wrapper.text()).toContain('No pudimos consultar tu pedido');
    await router.push('/pedidos/t2');
    await vi.waitFor(() => expect(wrapper.text()).toContain('Pago rechazado'));
    expect(store.state.payment.polling).toBe('idle');
  });

  it('an unknown order shows its own state and never polls', async () => {
    const getTransaction = vi.fn().mockRejectedValue(anApiError(404, 'NOT_FOUND'));
    const { store } = aStore({ api: fakeApi({ getTransaction }) });
    const { wrapper } = await renderWithStore(OrderView, { store, route: '/pedidos/nada' });
    expect(wrapper.text()).toContain('No encontramos ese pedido');
    expect(wrapper.text()).toContain('Revisa el enlace o vuelve a la tienda.');
    expect(wrapper.text()).not.toContain('Volver a consultar');
    await vi.advanceTimersByTimeAsync(20000);
    expect(getTransaction).toHaveBeenCalledTimes(1);
  });

  it('timeout recheck restarts the polling', async () => {
    const getTransaction = vi.fn().mockResolvedValue(aTransactionView({ status: 'PENDING' }));
    const { store } = aStore({ api: fakeApi({ getTransaction }) });
    const { wrapper } = await renderWithStore(OrderView, { store, route: '/pedidos/t1' });
    await vi.advanceTimersByTimeAsync(70000);
    await flushPromises();
    expect(store.state.payment.polling).toBe('timeout');
    expect(wrapper.text()).toContain('Seguimos confirmando');
    const before = getTransaction.mock.calls.length;
    await buttonByText(wrapper, 'Volver a consultar').trigger('click');
    await vi.advanceTimersByTimeAsync(2000);
    expect(getTransaction.mock.calls.length).toBeGreaterThan(before + 1);
    expect(store.state.payment.polling).toBe('polling');
    wrapper.unmount();
  });

  it('shows the network error and recheck only reads', async () => {
    const getTransaction = vi
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue(aTransactionView({ status: 'ERROR' }));
    const api = fakeApi({ getTransaction });
    const { store } = aStore({ api });
    const { wrapper } = await renderWithStore(OrderView, { store, route: '/pedidos/t1' });
    expect(wrapper.text()).toContain('No pudimos consultar tu pedido');
    await buttonByText(wrapper, 'Volver a consultar').trigger('click');
    await flushPromises();
    expect(wrapper.text()).toContain('No pudimos completar el pago');
    expect(api.createTransaction).not.toHaveBeenCalled();
  });

  it('back to the store queues the notice for every work', async () => {
    const getTransaction = vi.fn().mockResolvedValue(
      aTransactionView({
        status: 'APPROVED',
        items: [
          aTransactionItemView({
            assignedCopies: [4],
            product: { ...aTransactionItemView().product, stock: 6 },
          }),
        ],
      }),
    );
    const { store } = aStore({ api: fakeApi({ getTransaction }) });
    store.commit('payment/ADOPT_TRANSACTION', 't1');
    await store.dispatch('checkout/updateDelivery', { email: 'laura@example.com' });
    const { wrapper, router } = await renderWithStore(OrderView, { store, route: '/pedidos/t1' });
    expect(store.state.payment.transactionId).toBe('t1');
    await buttonByText(wrapper, 'Volver a la tienda').trigger('click');
    await vi.dynamicImportSettled();
    await flushPromises();
    expect(store.state.ui.pendingNotice).toBe('Aurora: la copia #4 es tuya.');
    expect(store.state.payment.transactionId).toBeNull();
    expect(store.state.payment.transaction).toBeNull();
    expect(store.state.checkout.delivery.email).toBe('laura@example.com');
    await vi.waitFor(() => expect(router.currentRoute.value.fullPath).toBe('/'));
  });

  it('back to the store from a non approved order queues no notice', async () => {
    const getTransaction = vi.fn().mockResolvedValue(aTransactionView({ status: 'EXPIRED' }));
    const { store } = aStore({ api: fakeApi({ getTransaction }) });
    const { wrapper, router } = await renderWithStore(OrderView, { store, route: '/pedidos/t1' });
    await buttonByText(wrapper, 'Volver a la tienda').trigger('click');
    await vi.dynamicImportSettled();
    await flushPromises();
    expect(store.state.ui.pendingNotice).toBeNull();
    await vi.waitFor(() => expect(router.currentRoute.value.fullPath).toBe('/'));
  });

  it('try another card reopens the card step with the delivery kept and the terms unchecked', async () => {
    const getTransaction = vi.fn().mockResolvedValue(aTransactionView({ status: 'DECLINED' }));
    const { store } = aStore({ api: fakeApi({ getTransaction }) });
    await store.dispatch('checkout/updateDelivery', {
      fullName: 'Laura Gómez',
      email: 'laura@example.com',
      phone: '3001234567',
      cityCode: 'BOG',
      addressLine: 'Calle 1 # 2-3',
    });
    await store.dispatch('checkout/setTerms', true);
    store.commit('checkout/SET_COMPLETED', { delivery: true, card: true });
    store.commit('checkout/SET_STEP', 'review');
    store.commit('payment/ADOPT_TRANSACTION', 't1');
    const kept = JSON.parse(JSON.stringify(store.state.checkout.delivery));
    const { wrapper, router } = await renderWithStore(OrderView, { store, route: '/pedidos/t1' });
    expect(store.state.checkout.acceptedTerms).toBe(false);
    await buttonByText(wrapper, 'Intentar con otra tarjeta').trigger('click');
    await vi.dynamicImportSettled();
    await flushPromises();
    await vi.waitFor(() => expect(router.currentRoute.value.fullPath).toBe('/pago'));
    expect(store.state.checkout.step).toBe('card');
    expect(store.state.checkout.completed).toEqual({ delivery: true, card: false });
    expect(store.state.checkout.delivery).toEqual(kept);
    expect(store.state.payment.transactionId).toBeNull();
  });

  it('an old declined order leaves a pending current transaction untouched', async () => {
    for (const label of ['Volver a la tienda']) {
      const getTransaction = vi
        .fn()
        .mockResolvedValue(aTransactionView({ id: 'old', status: 'DECLINED' }));
      const { store } = aStore({ api: fakeApi({ getTransaction }) });
      store.commit('payment/ADOPT_TRANSACTION', 't2');
      store.commit('payment/SET_STATUS', 'PENDING');
      store.commit('payment/SET_CARD_TOKEN', 'tok_2');
      store.commit('payment/SET_IDEMPOTENCY_KEY', 'k2');
      const { wrapper } = await renderWithStore(OrderView, { store, route: '/pedidos/old' });
      await buttonByText(wrapper, label).trigger('click');
      await vi.dynamicImportSettled();
      await flushPromises();
      const { payment } = store.state;
      expect(payment.transactionId, label).toBe('t2');
      expect(payment.status, label).toBe('PENDING');
      expect(payment.cardToken, label).toBe('tok_2');
      expect(payment.idempotencyKey, label).toBe('k2');
      wrapper.unmount();
    }
  });

  it('opening an old order keeps the purchase in progress', async () => {
    const getTransaction = vi
      .fn()
      .mockResolvedValue(aTransactionView({ id: 'old', status: 'APPROVED' }));
    const { store } = aStore({ api: fakeApi({ getTransaction }) });
    store.commit('payment/SET_CARD_TOKEN', 'tok_1');
    store.commit('payment/SET_IDEMPOTENCY_KEY', 'k1');
    store.commit('cart/SET_ITEMS', [{ productId: 'p1', quantity: 1 }]);
    const { wrapper } = await renderWithStore(OrderView, { store, route: '/pedidos/old' });
    expect(wrapper.text()).toContain('¡Pago aprobado!');
    expect(store.state.payment.cardToken).toBe('tok_1');
    expect(store.state.payment.idempotencyKey).toBe('k1');
    expect(store.state.cart.items).toHaveLength(1);
  });

  it('does not start polling when it unmounts while the first fetch is in flight', async () => {
    let release: (value: ReturnType<typeof aTransactionView>) => void = () => undefined;
    const getTransaction = vi.fn().mockReturnValue(
      new Promise((resolve) => {
        release = resolve;
      }),
    );
    const { store } = aStore({ api: fakeApi({ getTransaction }) });
    const { wrapper } = await renderWithStore(OrderView, { store, route: '/pedidos/t1' });
    expect(getTransaction).toHaveBeenCalledTimes(1);
    wrapper.unmount();
    release(aTransactionView({ status: 'PENDING' }));
    await vi.advanceTimersByTimeAsync(20000);
    expect(getTransaction).toHaveBeenCalledTimes(1);
    expect(store.state.payment.polling).not.toBe('polling');
  });

  it('never polls the old id when the route id changes during the first fetch', async () => {
    const releases: Record<string, (value: ReturnType<typeof aTransactionView>) => void> = {};
    const getTransaction = vi.fn().mockImplementation(
      (id: string) =>
        new Promise((resolve) => {
          releases[id] = resolve;
        }),
    );
    const { store } = aStore({ api: fakeApi({ getTransaction }) });
    const { wrapper, router } = await renderWithStore(OrderView, { store, route: '/pedidos/t1' });
    await router.push('/pedidos/t2');
    await flushPromises();
    releases.t2?.(aTransactionView({ id: 't2', status: 'DECLINED' }));
    await flushPromises();
    releases.t1?.(aTransactionView({ id: 't1', status: 'PENDING' }));
    await vi.advanceTimersByTimeAsync(20000);
    const ids = getTransaction.mock.calls.map((call) => call[0]);
    expect(ids.filter((item) => item === 't1')).toHaveLength(1);
    expect(wrapper.text()).toContain('Pago rechazado');
  });

  it('unmounting aborts the pending getTransaction signal', async () => {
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
    const { wrapper } = await renderWithStore(OrderView, { store, route: '/pedidos/t1' });
    expect(signals[0].aborted).toBe(false);
    wrapper.unmount();
    await flushPromises();
    expect(signals.every((signal) => signal.aborted)).toBe(true);
    expect(getTransaction).toHaveBeenCalledTimes(1);
    expect(store.state.payment.polling).not.toBe('error');
    expect(store.state.payment.error).toBeNull();
  });

  it('unmounting aborts the signal of a pending poll request', async () => {
    const signals: AbortSignal[] = [];
    const getTransaction = vi
      .fn()
      .mockResolvedValueOnce(aTransactionView({ status: 'PENDING' }))
      .mockImplementation(
        (_id: string, options?: { signal?: AbortSignal }) =>
          new Promise((_resolve, reject) => {
            const signal = options?.signal as AbortSignal;
            signals.push(signal);
            signal.addEventListener('abort', () => reject(new RequestAbortedError()));
          }),
      );
    const { store } = aStore({ api: fakeApi({ getTransaction }) });
    const { wrapper } = await renderWithStore(OrderView, { store, route: '/pedidos/t1' });
    await vi.advanceTimersByTimeAsync(2000);
    expect(signals).toHaveLength(1);
    expect(signals[0].aborted).toBe(false);
    wrapper.unmount();
    await flushPromises();
    expect(signals[0].aborted).toBe(true);
    await vi.advanceTimersByTimeAsync(20000);
    expect(getTransaction).toHaveBeenCalledTimes(2);
  });
});
