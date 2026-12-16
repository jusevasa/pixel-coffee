import { fakeApi } from '@tests/support/factories/api.fake';
import { memoryStorage } from '@tests/support/factories/storage.fakes';
import { aStore } from '@tests/support/factories/store.factory';
import { aTransactionView } from '@tests/support/factories/transaction-view.factory';
import { atCard, atReview, inCart } from '@tests/support/pay-flow.fixtures';
import { cartRaw, rawWithPayment } from '@tests/support/persistence.fixtures';
import { renderWithStore } from '@tests/support/render';
import { flushPromises, type VueWrapper } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';
import { CART_STORAGE_KEY } from '@/store/persistence/cart-persistence';
import { STORAGE_KEY } from '@/store/persistence/persistence.constants';
import type { AppActions, AppStore } from '@/store/types/app-store';
import PayView from '@/views/PayView.vue';

const toast = vi.hoisted(() => vi.fn());
vi.mock('vue-sonner', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-sonner')>()),
  toast,
}));

function stubDispatch(store: AppStore, overrides: Record<string, unknown>) {
  const real = store.dispatch.bind(store);
  const spy = vi
    .spyOn(store, 'dispatch')
    .mockImplementation((<K extends keyof AppActions>(
      type: K,
      ...args: Parameters<AppActions[K]>
    ) =>
      type in overrides
        ? Promise.resolve(overrides[type])
        : real(type, ...args)) as typeof store.dispatch);
  return spy;
}

function step(wrapper: VueWrapper, name: string) {
  return wrapper.get(`[data-testid="step-${name}"]`);
}

async function render(store: AppStore) {
  return renderWithStore(PayView, { store, route: '/pago' });
}

describe('PayView', () => {
  beforeEach(() => {
    toast.mockReset();
  });

  it('sends an empty cart to the collection', async () => {
    const { router } = await render((await atCardEmpty()).store);
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('collection'));
  });

  it('sends a purchase in progress to its order', async () => {
    const { store } = await inCart();
    store.commit('payment/ADOPT_TRANSACTION', 't1');
    const { router } = await render(store);
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('order'));
    expect(router.currentRoute.value.params.id).toBe('t1');
  });

  describe('with an unanswered payment', () => {
    it('shows only the confirming panel and goes to the order once it settles', async () => {
      const { store } = await atReview();
      store.commit('payment/SET_PAY_ATTEMPTED', true);
      const spy = stubDispatch(store, { 'payment/replayUntilSettled': 't9' });
      const { wrapper, router } = await render(store);
      expect(wrapper.text()).toContain('Estamos confirmando tu pago anterior');
      expect(wrapper.find('[data-testid="step-delivery"]').exists()).toBe(false);
      expect(spy).toHaveBeenCalledWith('payment/replayUntilSettled');
      await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('order'));
      expect(router.currentRoute.value.params.id).toBe('t9');
    });

    it('after the flow expired, a stored attempt still replays with its key instead of a fresh flow', async () => {
      const storage = memoryStorage({
        [STORAGE_KEY]: rawWithPayment({ payAttempted: true }),
        [CART_STORAGE_KEY]: cartRaw(),
      });
      const createTransaction = vi.fn().mockResolvedValue(aTransactionView({ id: 't9' }));
      const { store } = aStore({ storage, api: fakeApi({ createTransaction }) });
      const { wrapper, router } = await render(store);
      expect(wrapper.find('[data-testid="step-delivery"]').exists()).toBe(false);
      await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('order'));
      expect(router.currentRoute.value.params.id).toBe('t9');
      expect(createTransaction).toHaveBeenCalledTimes(1);
      expect(createTransaction.mock.calls[0][1]).toBe('k1');
    });

    it('offers to try again when it could not settle', async () => {
      const { store } = await atReview();
      store.commit('payment/SET_PAY_ATTEMPTED', true);
      const spy = stubDispatch(store, { 'payment/replayUntilSettled': null });
      const { wrapper } = await render(store);
      await wrapper.get('[data-testid="replay-retry"]').trigger('click');
      await flushPromises();
      const calls = spy.mock.calls.filter(
        (call) => String(call[0]) === 'payment/replayUntilSettled',
      );
      expect(calls).toHaveLength(2);
    });

    it('returns to the steps when the attempt was cleared', async () => {
      const { store } = await atReview();
      store.commit('payment/SET_PAY_ATTEMPTED', true);
      const real = store.dispatch.bind(store);
      vi.spyOn(store, 'dispatch').mockImplementation((<K extends keyof AppActions>(
        type: K,
        ...args: Parameters<AppActions[K]>
      ) => {
        if (type !== 'payment/replayUntilSettled') return real(type, ...args);
        store.commit('payment/SET_PAY_ATTEMPTED', false);
        return Promise.resolve(null);
      }) as typeof store.dispatch);
      const { wrapper } = await render(store);
      await vi.waitFor(() =>
        expect(wrapper.find('[data-testid="step-delivery"]').exists()).toBe(true),
      );
      expect(wrapper.text()).not.toContain('Estamos confirmando');
    });
  });

  describe('paying with the real store', () => {
    function deferred() {
      let resolve: (view: ReturnType<typeof aTransactionView>) => void = () => undefined;
      const promise = new Promise<ReturnType<typeof aTransactionView>>((done) => {
        resolve = done;
      });
      return { promise, resolve };
    }

    it('keeps the pay button, busy as Procesando, while the first POST is in flight', async () => {
      const post = deferred();
      const createTransaction = vi.fn().mockReturnValue(post.promise);
      const { store } = await atReview({ deps: { api: fakeApi({ createTransaction }) } });
      const { wrapper, router } = await render(store);
      await wrapper.get('[data-testid="pay"]').trigger('click');
      await flushPromises();
      expect(store.state.payment.payAttempted).toBe(true);
      expect(wrapper.get('[data-testid="pay"]').text()).toBe('Procesando…');
      expect(wrapper.text()).not.toContain('Estamos confirmando tu pago anterior');
      expect(wrapper.find('[data-testid="replay-retry"]').exists()).toBe(false);
      post.resolve(aTransactionView({ id: 't7', status: 'PENDING' }));
      await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('order'));
      expect(router.currentRoute.value.params.id).toBe('t7');
      expect(createTransaction).toHaveBeenCalledTimes(1);
    });

    it('replays by itself after a network failure and ends on the order', async () => {
      const createTransaction = vi
        .fn()
        .mockRejectedValueOnce(new Error('network'))
        .mockResolvedValue(aTransactionView({ id: 't7', status: 'PENDING' }));
      const { store } = await atReview({ deps: { api: fakeApi({ createTransaction }) } });
      const { wrapper, router } = await render(store);
      await wrapper.get('[data-testid="pay"]').trigger('click');
      await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('order'));
      expect(createTransaction).toHaveBeenCalledTimes(2);
      const [first, second] = createTransaction.mock.calls;
      expect(second[1]).toBe(first[1]);
    });

    for (const status of ['APPROVED', 'DECLINED'] as const) {
      it(`keeps showing Procesando and the same total until the order opens when it answers ${status}`, async () => {
        const createTransaction = vi.fn().mockResolvedValue(aTransactionView({ id: 't8', status }));
        const { store } = await atReview({ deps: { api: fakeApi({ createTransaction }) } });
        const { wrapper, router } = await render(store);
        let release: () => void = () => undefined;
        const held = new Promise<void>((resolve) => {
          release = resolve;
        });
        router.beforeEach((to) => (to.name === 'order' ? held.then(() => true) : true));
        await wrapper.get('[data-testid="pay"]').trigger('click');
        await vi.waitFor(() => expect(store.state.payment.transactionId).toBe('t8'));
        await flushPromises();
        expect(router.currentRoute.value.name).toBe('pay');
        expect(wrapper.get('[data-testid="pay"]').text()).toBe('Procesando…');
        expect(wrapper.get('[data-testid="summary-toggle"]').text()).toContain('$105.000');
        expect(wrapper.find('[data-testid="step-card"]').exists()).toBe(false);
        expect(wrapper.find('input[autocomplete="cc-number"]').exists()).toBe(false);
        release();
        await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('order'));
      });
    }

    for (const status of ['APPROVED', 'DECLINED', 'PENDING'] as const) {
      it(`goes to the order when a reload replay settles ${status}`, async () => {
        const createTransaction = vi.fn().mockResolvedValue(aTransactionView({ id: 't9', status }));
        const { store } = await atReview({ deps: { api: fakeApi({ createTransaction }) } });
        store.commit('payment/SET_PAY_ATTEMPTED', true);
        const { router } = await render(store);
        await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('order'));
        expect(router.currentRoute.value.params.id).toBe('t9');
        expect(createTransaction).toHaveBeenCalledTimes(1);
      });

      it(`goes to the order when the first payment answers ${status} at once`, async () => {
        const createTransaction = vi.fn().mockResolvedValue(aTransactionView({ id: 't8', status }));
        const { store } = await atReview({ deps: { api: fakeApi({ createTransaction }) } });
        const { wrapper, router } = await render(store);
        await wrapper.get('[data-testid="pay"]').trigger('click');
        await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('order'));
        expect(router.currentRoute.value.params.id).toBe('t8');
        expect(createTransaction).toHaveBeenCalledTimes(1);
      });
    }
  });

  describe('loading', () => {
    it('shows a page-shaped skeleton while it loads', async () => {
      const { store, deps } = await inCart();
      let release: (value: never) => void = () => undefined;
      vi.mocked(deps.api.getAcceptanceTokens).mockReturnValue(
        new Promise((resolve) => {
          release = resolve as typeof release;
        }),
      );
      const rendering = render(store);
      const { wrapper } = await rendering;
      const status = wrapper.get('[role="status"]');
      expect(status.attributes('aria-busy')).toBe('true');
      expect(status.text()).toBe('Cargando tu pedido…');
      expect(wrapper.find('[data-testid="step-delivery"]').exists()).toBe(false);
      release({
        acceptanceToken: 'a',
        acceptancePermalink: 'https://example.com/a',
        personalAuthToken: 'p',
        personalAuthPermalink: 'https://example.com/p',
      } as never);
      await vi.waitFor(() => expect(wrapper.find('[role="status"]').exists()).toBe(false));
      expect(wrapper.find('[data-testid="step-delivery"]').exists()).toBe(true);
    });
  });

  describe('accordion', () => {
    it('opens only the current step and locks the future ones', async () => {
      const { store } = await inCart();
      const { wrapper } = await render(store);
      expect(step(wrapper, 'delivery').attributes('data-state')).toBe('open');
      expect(step(wrapper, 'card').attributes('data-state')).toBe('closed');
      expect(step(wrapper, 'card').get('button').attributes('disabled')).toBeDefined();
      expect(step(wrapper, 'review').get('button').attributes('disabled')).toBeDefined();
      expect(step(wrapper, 'delivery').get('button').attributes('disabled')).toBeUndefined();
      expect(wrapper.text()).toContain('Entrega');
      expect(wrapper.text()).toContain('Tarjeta');
      expect(wrapper.text()).toContain('Revisar y pagar');
    });

    it('locks the card form while validating', async () => {
      const { store } = await atCard();
      const { wrapper } = await render(store);
      const card = step(wrapper, 'card');
      const controls = () => [
        card.get('fieldset').element,
        card.get('input[autocomplete="cc-number"]').element,
        card.get('[role="combobox"]').element,
        card.get('[role="checkbox"]').element,
      ];
      for (const element of controls()) expect(element.matches(':disabled')).toBe(false);
      store.commit('payment/SET_BUSY', 'tokenizing');
      await nextTick();
      for (const element of controls()) expect(element.matches(':disabled')).toBe(true);
    });

    it('shows the delivery summary and edits it', async () => {
      const { store } = await atCard();
      const spy = stubDispatch(store, { 'checkout/editStep': true });
      const { wrapper } = await render(store);
      expect(step(wrapper, 'card').attributes('data-state')).toBe('open');
      expect(step(wrapper, 'delivery').attributes('data-state')).toBe('closed');
      expect(step(wrapper, 'delivery').text()).toContain('Calle 1 # 2-3, Bogotá');
      await wrapper.get('[data-testid="edit-delivery"]').trigger('click');
      expect(spy).toHaveBeenCalledWith('checkout/editStep', 'delivery');
    });

    it('shows the card summary on the review step and edits the card', async () => {
      const { store } = await atReview();
      const spy = stubDispatch(store, { 'checkout/editStep': true });
      const { wrapper } = await render(store);
      expect(step(wrapper, 'review').attributes('data-state')).toBe('open');
      expect(step(wrapper, 'card').text()).toContain('VISA •••• 4242 · 3 cuotas');
      await wrapper.get('[data-testid="edit-card"]').trigger('click');
      expect(spy).toHaveBeenCalledWith('checkout/editStep', 'card');
    });
  });

  describe('focus', () => {
    function trigger(wrapper: VueWrapper, name: string) {
      return step(wrapper, name).get('[data-slot="accordion-trigger"]').element;
    }

    it('moves the focus to the step that opens', async () => {
      const { store } = await atCard();
      const { wrapper } = await renderWithStore(PayView, { store, route: '/pago', attach: true });
      expect(document.activeElement).toBe(document.body);
      await store.dispatch('checkout/editStep', 'delivery');
      await flushPromises();
      expect(document.activeElement).toBe(trigger(wrapper, 'delivery'));
      store.commit('checkout/SET_STEP', 'card');
      await flushPromises();
      expect(document.activeElement).toBe(trigger(wrapper, 'card'));
      wrapper.unmount();
    });
  });

  describe('buttons', () => {
    it('continues to the card', async () => {
      const { store } = await inCart();
      const spy = stubDispatch(store, { 'checkout/completeDelivery': true });
      const { wrapper } = await renderWithStore(PayView, { store, route: '/pago', attach: true });
      const button = wrapper.get('[data-testid="continue-card"]');
      expect(button.text()).toBe('Continuar a la tarjeta');
      await button.trigger('click');
      expect(spy).toHaveBeenCalledWith('checkout/completeDelivery');
      wrapper.unmount();
    });

    it('continues to the card when Enter submits the delivery form', async () => {
      const { store } = await inCart();
      const spy = stubDispatch(store, { 'checkout/completeDelivery': true });
      const { wrapper } = await render(store);
      const form = step(wrapper, 'delivery').get('form');
      const button = wrapper.get<HTMLButtonElement>('[data-testid="continue-card"]');
      expect(button.attributes('type')).toBe('submit');
      expect(button.element.form).toBe(form.element);
      await form.trigger('submit');
      const types = spy.mock.calls.map(([type]) => String(type));
      expect(types.filter((type) => type === 'checkout/completeDelivery')).toHaveLength(1);
    });

    it('reviews the order and is busy while tokenizing or quoting', async () => {
      const { store } = await atCard();
      const spy = stubDispatch(store, { 'checkout/reviewOrder': true });
      const { wrapper } = await render(store);
      const button = wrapper.get('[data-testid="review-order"]');
      expect(button.text()).toBe('Revisar pedido');
      await button.trigger('click');
      expect(spy).toHaveBeenCalledWith('checkout/reviewOrder');
      store.commit('payment/SET_BUSY', 'tokenizing');
      await flushPromises();
      expect(button.text()).toBe('Validando tarjeta…');
      expect(button.attributes('disabled')).toBeDefined();
      store.commit('payment/SET_BUSY', null);
      store.commit('checkout/SET_QUOTING', true);
      await flushPromises();
      expect(button.text()).toBe('Validando tarjeta…');
    });

    it('shows a failed terms load once, in the terms field', async () => {
      const getAcceptanceTokens = vi.fn().mockRejectedValue(new Error('down'));
      const { store } = await atCard({ deps: { api: fakeApi({ getAcceptanceTokens }) } });
      const { wrapper } = await render(store);
      expect(wrapper.text().split('No pudimos cargar los términos')).toHaveLength(2);
    });

    it('shows the terms in the card step', async () => {
      const { store } = await atCard();
      const { wrapper } = await render(store);
      expect(step(wrapper, 'card').find('[data-testid="terms-checkbox"]').exists()).toBe(true);
    });

    it('pays the fresh total on the review step', async () => {
      const createTransaction = vi.fn().mockResolvedValue(aTransactionView({ id: 't3' }));
      const { store } = await atReview({ deps: { api: fakeApi({ createTransaction }) } });
      const { wrapper, router } = await render(store);
      const pay = wrapper.get('[data-testid="pay"]');
      expect(pay.text()).toBe('Pagar $105.000');
      await pay.trigger('click');
      await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('order'));
      expect(router.currentRoute.value.params.id).toBe('t3');
    });
  });

  describe('load sequence', () => {
    it('loads the catalog, the cities and the acceptance links', async () => {
      const { store, deps } = await inCart();
      store.commit('catalog/SET_DELIVERY', null);
      store.commit('catalog/SET_PRODUCTS', []);
      store.commit('catalog/SET_PRODUCTS', [{ ...(await deps.api.listProducts()) }[0]]);
      await render(store);
      expect(deps.api.getDeliveryOptions).toHaveBeenCalled();
      expect(deps.api.getAcceptanceTokens).toHaveBeenCalled();
      expect(store.state.payment.acceptance).not.toBeNull();
    });

    it('lists the products when the catalog was never loaded and toasts what reconcile changed', async () => {
      const { store, deps } = await inCart({ items: [{ productId: 'p1', quantity: 5 }] });
      store.commit('catalog/SET_PRODUCTS', []);
      store.state.catalog.listed = false;
      vi.mocked(deps.api.listProducts).mockResolvedValue([
        { ...(await deps.api.getProduct('aurora')), stock: 2 },
      ]);
      await render(store);
      expect(deps.api.listProducts).toHaveBeenCalled();
      expect(toast).toHaveBeenCalledTimes(1);
      expect(store.state.cart.items[0].quantity).toBe(2);
    });

    it('enters the review when the restored step is the review', async () => {
      const { store } = await atReview();
      const spy = vi.spyOn(store, 'dispatch');
      await render(store);
      expect(spy).toHaveBeenCalledWith('checkout/enterReview');
    });

    it('goes home when reconcile leaves the cart empty', async () => {
      const { store, deps } = await inCart();
      store.state.catalog.listed = false;
      vi.mocked(deps.api.listProducts).mockResolvedValue([
        { ...(await deps.api.getProduct('aurora')), stock: 0 },
      ]);
      const { router } = await render(store);
      await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('collection'));
      expect(toast).toHaveBeenCalled();
    });
  });

  describe('notices', () => {
    it('shows a queued notice as a toast while open', async () => {
      const { store } = await inCart();
      const { wrapper } = await render(store);
      expect(wrapper.exists()).toBe(true);
      await store.dispatch('ui/queueNotice', 'Se agotó una obra');
      await flushPromises();
      expect(toast).toHaveBeenCalledWith('Se agotó una obra');
      expect(store.state.ui.pendingNotice).toBeNull();
    });

    it('sends the view home with the notice when the shortages emptied the cart', async () => {
      const { store } = await inCart();
      const { router } = await render(store);
      await store.dispatch('ui/queueNotice', 'Ya no quedan copias');
      store.commit('checkout/SET_CART_EMPTIED', true);
      await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('collection'));
      expect(toast).toHaveBeenCalledWith('Ya no quedan copias');
      expect(store.state.checkout.cartEmptied).toBe(false);
    });
  });

  describe('layout', () => {
    it('toggles the order summary from the mobile bar', async () => {
      const { store } = await inCart();
      const { wrapper } = await render(store);
      const bar = wrapper.get('[data-testid="summary-toggle"]');
      expect(bar.text()).toContain('Tu pedido · $180.000');
      const summary = wrapper.get('[data-testid="order-summary"]');
      expect(summary.classes()).toContain('hidden');
      await bar.trigger('click');
      expect(summary.classes()).not.toContain('hidden');
      expect(summary.classes()).toContain('md:sticky');
      expect(summary.classes()).toContain('order-first');
      expect(summary.classes()).toContain('md:order-none');
      expect(bar.attributes('aria-controls')).toBe(summary.attributes('id'));
      expect(bar.attributes('aria-expanded')).toBe('true');
    });

    it('uses the fresh quote total in the bar and the summary', async () => {
      const { store } = await atReview();
      const { wrapper } = await render(store);
      expect(wrapper.get('[data-testid="summary-toggle"]').text()).toContain(
        'Tu pedido · $105.000',
      );
      expect(wrapper.get('[data-testid="order-summary"]').text()).toContain('Envío · Bogotá');
    });
  });
});

async function atCardEmpty() {
  const { aStore } = await import('@tests/support/factories/store.factory');
  return aStore();
}
