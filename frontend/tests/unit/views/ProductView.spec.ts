import { fakeApi } from '@tests/support/factories/api.fake';
import { anApiError } from '@tests/support/factories/api-error.factory';
import { aProduct } from '@tests/support/factories/product.factory';
import { aQuote } from '@tests/support/factories/quote.factory';
import { memoryStorage } from '@tests/support/factories/storage.fakes';
import { aStore } from '@tests/support/factories/store.factory';
import {
  aTransactionItemView,
  aTransactionView,
} from '@tests/support/factories/transaction-view.factory';
import { renderWithStore } from '@tests/support/render';
import { flushPromises } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RequestAbortedError } from '@/services/api/request-aborted.error';
import ProductView from '@/views/ProductView.vue';

const toast = vi.hoisted(() => vi.fn());
vi.mock('vue-sonner', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-sonner')>()),
  toast,
}));

const delivery = {
  fullName: 'Ana Pérez',
  email: 'ana@example.com',
  phone: '3001234567',
  cityCode: 'BOG',
  addressLine: 'Calle 1 # 2-3',
  addressDetail: '',
  acceptedTerms: true,
};

function storeWith(product = aProduct(), extra: Parameters<typeof aStore>[0] = {}) {
  const api = fakeApi({ getProduct: vi.fn().mockResolvedValue(product) });
  return aStore({ api, ...extra }).store;
}

describe('ProductView', () => {
  beforeEach(() => {
    toast.mockReset();
  });

  it('renders the work with price, edition, stock and delivery line', async () => {
    const { wrapper, store } = await renderWithStore(ProductView, {
      route: '/obras/aurora',
      store: storeWith(),
    });
    expect(wrapper.get('h1').text()).toBe('Aurora');
    expect(wrapper.text()).toContain('Lámina impresa 30×30 cm · Edición numerada de 10');
    expect(wrapper.text()).toContain('Una obra');
    expect(wrapper.text()).toContain('$90.000');
    expect(wrapper.text()).toContain('Quedan 5 de 10');
    expect(wrapper.text()).toContain('Pagar con tarjeta de crédito');
    expect(wrapper.text()).toContain(
      'Envío a toda Colombia · Bogotá $10.000 · resto del país $12.000',
    );
    expect(wrapper.get('a[href="/"]').text()).toContain('Colección');
    expect(store.state.checkout.slug).toBe('aurora');
  });

  it('loads the hero image eagerly with high priority', async () => {
    const { wrapper } = await renderWithStore(ProductView, {
      route: '/obras/aurora',
      store: storeWith(),
    });
    const hero = wrapper.get('img');
    expect(hero.attributes('loading')).toBe('eager');
    expect(hero.attributes('fetchpriority')).toBe('high');
    expect(hero.attributes('width')).toBe('512');
    expect(hero.attributes('height')).toBe('512');
    expect(hero.classes()).toContain('pixelated');
  });

  it('changes the quantity within the stock limit', async () => {
    const { wrapper, store } = await renderWithStore(ProductView, {
      route: '/obras/aurora',
      store: storeWith(aProduct({ stock: 2 })),
    });
    await wrapper.get('[aria-label="Agregar una"]').trigger('click');
    expect(store.state.checkout.quantity).toBe(2);
    expect(wrapper.get('[aria-label="Agregar una"]').attributes('disabled')).toBeDefined();
  });

  it('grays out the image of a sold out product', async () => {
    const { wrapper } = await renderWithStore(ProductView, {
      route: '/obras/aurora',
      store: storeWith(aProduct({ stock: 0 })),
    });
    expect(wrapper.get('img').classes()).toContain('grayscale');
  });

  it('keeps the image in color when the product has stock', async () => {
    const { wrapper } = await renderWithStore(ProductView, {
      route: '/obras/aurora',
      store: storeWith(aProduct({ stock: 5 })),
    });
    expect(wrapper.get('img').classes()).not.toContain('grayscale');
  });

  it('switches the pay button to Agotada when the stock drops to zero', async () => {
    const { wrapper, store } = await renderWithStore(ProductView, {
      route: '/obras/aurora',
      store: storeWith(),
    });
    expect(wrapper.get('[data-testid="pay-button"]').text()).toBe('Pagar con tarjeta de crédito');
    await store.dispatch('catalog/applyStock', { productId: 'p1', stock: 0 });
    await flushPromises();
    expect(wrapper.get('[data-testid="pay-button"]').text()).toBe('Agotada');
  });

  it('disables the pay button when sold out', async () => {
    const { wrapper } = await renderWithStore(ProductView, {
      route: '/obras/aurora',
      store: storeWith(aProduct({ stock: 0 })),
    });
    const pay = wrapper.get('[data-testid="pay-button"]');
    expect(pay.text()).toBe('Agotada');
    expect(pay.attributes('disabled')).toBeDefined();
  });

  it('pay button starts the details step', async () => {
    const { wrapper, store } = await renderWithStore(ProductView, {
      route: '/obras/aurora',
      store: storeWith(),
    });
    await wrapper.get('[data-testid="pay-button"]').trigger('click');
    expect(store.state.checkout.step).toBe('details');
    expect(store.state.ui.detailsOpen).toBe(true);
    wrapper.unmount();
  });

  it('mounts the payment dialog when the details open and drops it when they close', async () => {
    const { wrapper, store } = await renderWithStore(ProductView, {
      route: '/obras/aurora',
      store: storeWith(),
    });
    expect(document.body.textContent).not.toContain('Pago y entrega');
    await wrapper.get('[data-testid="pay-button"]').trigger('click');
    await vi.waitFor(() => expect(document.body.textContent).toContain('Pago y entrega'));
    await store.dispatch('checkout/backToProduct');
    await vi.waitFor(() => expect(document.body.textContent).not.toContain('Pago y entrega'));
    wrapper.unmount();
  });

  it('shows the queued notice once', async () => {
    const store = storeWith();
    await store.dispatch('ui/queueNotice', 'Quedan menos láminas de las que pediste');
    await renderWithStore(ProductView, { route: '/obras/aurora', store });
    expect(toast).toHaveBeenCalledTimes(1);
    expect(toast).toHaveBeenCalledWith('Quedan menos láminas de las que pediste');
    expect(store.state.ui.pendingNotice).toBeNull();
  });

  it('shows a notice queued while mounted', async () => {
    const store = storeWith();
    await renderWithStore(ProductView, { route: '/obras/aurora', store });
    expect(toast).not.toHaveBeenCalled();
    await store.dispatch('ui/queueNotice', 'Se agotó');
    await flushPromises();
    expect(toast).toHaveBeenCalledTimes(1);
    expect(toast).toHaveBeenCalledWith('Se agotó');
  });

  it('shows the 404 view for an unknown slug', async () => {
    const api = fakeApi({ getProduct: vi.fn().mockRejectedValue(anApiError(404, 'NOT_FOUND')) });
    const { wrapper } = await renderWithStore(ProductView, {
      route: '/obras/nada',
      store: aStore({ api }).store,
    });
    expect(wrapper.get('h1').text()).toBe('Esta página no existe');
    expect(wrapper.find('a[href="/"]').exists()).toBe(true);
  });

  it('shows a retryable error for other failures', async () => {
    const getProduct = vi
      .fn()
      .mockRejectedValueOnce(anApiError(500, 'X'))
      .mockResolvedValue(aProduct());
    const { wrapper } = await renderWithStore(ProductView, {
      route: '/obras/aurora',
      store: aStore({ api: fakeApi({ getProduct }) }).store,
    });
    expect(wrapper.text()).toContain('No pudimos cargar la obra');
    await wrapper.get('[data-testid="retry"]').trigger('click');
    await vi.waitFor(() => expect(wrapper.get('h1').text()).toBe('Aurora'));
  });

  it('shows a loading state while the work is pending', async () => {
    const getProduct = vi.fn().mockReturnValue(new Promise(() => {}));
    const { wrapper } = await renderWithStore(ProductView, {
      route: '/obras/aurora',
      store: aStore({ api: fakeApi({ getProduct }) }).store,
    });
    expect(wrapper.text()).toContain('Cargando obra');
  });

  it('renders the detail skeleton as a busy status while the work is pending', async () => {
    const getProduct = vi.fn().mockReturnValue(new Promise(() => {}));
    const { wrapper } = await renderWithStore(ProductView, {
      route: '/obras/aurora',
      store: aStore({ api: fakeApi({ getProduct }) }).store,
    });
    const status = wrapper.get('[role="status"][aria-busy="true"]');
    expect(status.text()).toContain('Cargando obra…');
    expect(status.find('[data-slot="skeleton"].aspect-square').exists()).toBe(true);
    expect(status.get('.sr-only').text()).toBe('Cargando obra…');
    expect(wrapper.find('main').exists()).toBe(true);
    expect(wrapper.get('main').attributes('role')).toBeUndefined();
    expect(wrapper.find('h1').exists()).toBe(false);
    const loaded = await renderWithStore(ProductView, {
      route: '/obras/aurora',
      store: storeWith(),
    });
    expect(wrapper.get('main').attributes('class')).toBe(
      loaded.wrapper.get('main').attributes('class'),
    );
  });

  it('hides the delivery line when the options cannot be loaded', async () => {
    const api = fakeApi({
      getProduct: vi.fn().mockResolvedValue(aProduct()),
      getDeliveryOptions: vi.fn().mockRejectedValue(new Error('x')),
    });
    const { wrapper } = await renderWithStore(ProductView, {
      route: '/obras/aurora',
      store: aStore({ api }).store,
    });
    expect(wrapper.text()).not.toContain('resto del país');
    expect(wrapper.get('h1').text()).toBe('Aurora');
  });

  it('restores a half-done flow for the same slug', async () => {
    const storage = memoryStorage();
    const first = storeWith(aProduct(), { storage });
    await first.dispatch('catalog/fetchProduct', { slug: 'aurora' });
    await first.dispatch('checkout/selectProduct', aProduct());
    await first.dispatch('checkout/startDetails');

    const second = storeWith(aProduct(), { storage });
    expect(second.state.ui.detailsOpen).toBe(false);
    const { wrapper } = await renderWithStore(ProductView, {
      route: '/obras/aurora',
      store: second,
    });
    expect(second.state.checkout.step).toBe('details');
    expect(second.state.ui.detailsOpen).toBe(true);
    wrapper.unmount();
  });

  it('does not restore the flow of another slug', async () => {
    const storage = memoryStorage();
    const first = storeWith(aProduct(), { storage });
    await first.dispatch('checkout/selectProduct', aProduct());
    await first.dispatch('checkout/startDetails');

    const other = aProduct({ id: 'p2', slug: 'luna', name: 'Luna' });
    const second = storeWith(other, { storage });
    await renderWithStore(ProductView, { route: '/obras/luna', store: second });
    expect(second.state.ui.detailsOpen).toBe(false);
  });

  it('shows the summary layer once the step is summary', async () => {
    const { wrapper, store } = await renderWithStore(ProductView, {
      route: '/obras/aurora',
      store: storeWith(),
    });
    expect(wrapper.find('[aria-label="Resumen"]').exists()).toBe(false);
    store.commit('payment/SET_CARD_TOKEN', 'tok_1');
    store.commit('checkout/SET_CARD_META', { brand: 'VISA', last4: '4242', installments: 1 });
    store.commit('checkout/SET_QUOTE', aQuote());
    store.commit('checkout/SET_STEP', 'summary');
    await flushPromises();
    expect(wrapper.get('[aria-label="Resumen"]').text()).toContain('Resumen');
  });

  it('does not pop the dialog of another product after going back with the sheet open', async () => {
    const aurora = aProduct();
    const luna = aProduct({ id: 'p2', slug: 'luna', name: 'Luna' });
    const getProduct = vi
      .fn()
      .mockImplementation((slug: string) =>
        slug === 'luna' ? new Promise(() => undefined) : Promise.resolve(aurora),
      );
    const api = fakeApi({ listProducts: vi.fn().mockResolvedValue([aurora, luna]), getProduct });
    const { store } = aStore({ api });
    await store.dispatch('catalog/fetchProducts');
    await store.dispatch('checkout/selectProduct', aurora);
    await store.dispatch('checkout/startDetails');
    const dialogs = () => document.body.querySelectorAll('[role="dialog"]').length;
    const before = dialogs();
    const { wrapper } = await renderWithStore(ProductView, { route: '/obras/luna', store });
    expect(wrapper.get('h1').text()).toBe('Luna');
    expect(store.state.ui.detailsOpen).toBe(true);
    expect(dialogs()).toBe(before);
    wrapper.unmount();
  });

  it('a restored quantity of 3 with stock 1 shows 1', async () => {
    const storage = memoryStorage();
    const first = storeWith(aProduct(), { storage });
    await first.dispatch('catalog/fetchProduct', { slug: 'aurora' });
    await first.dispatch('checkout/selectProduct', aProduct());
    await first.dispatch('checkout/setQuantity', 3);

    const second = storeWith(aProduct({ stock: 1 }), { storage });
    expect(second.state.checkout.quantity).toBe(3);
    const { wrapper } = await renderWithStore(ProductView, {
      route: '/obras/aurora',
      store: second,
    });
    expect(second.state.checkout.quantity).toBe(1);
    expect(wrapper.get('[aria-live="polite"]').text()).toBe('1');
    expect(wrapper.text()).toContain('¡Últimas 1!');
  });

  it('pay starts the flow for the product on screen when a cached product is shown after a failed refresh', async () => {
    const aurora = aProduct();
    const luna = aProduct({ id: 'p2', slug: 'luna', name: 'Luna' });
    const api = fakeApi({
      listProducts: vi.fn().mockResolvedValue([aurora, luna]),
      getProduct: vi.fn().mockRejectedValue(anApiError(500, 'X')),
    });
    const { store } = aStore({ api });
    await store.dispatch('catalog/fetchProducts');
    await store.dispatch('checkout/selectProduct', aurora);
    await store.dispatch('checkout/setQuantity', 2);
    const { wrapper } = await renderWithStore(ProductView, { route: '/obras/luna', store });
    expect(wrapper.get('h1').text()).toBe('Luna');
    expect(store.state.checkout.productId).toBe('p1');
    await wrapper.get('[data-testid="pay-button"]').trigger('click');
    await flushPromises();
    expect(store.state.checkout.productId).toBe('p2');
    expect(store.state.checkout.slug).toBe('luna');
    expect(store.state.checkout.quantity).toBe(1);
    expect(store.state.checkout.step).toBe('details');
    expect(store.state.ui.detailsOpen).toBe(true);
    wrapper.unmount();
  });

  it('shows the quote error in the reopened dialog when the restored summary cannot be quoted', async () => {
    const storage = memoryStorage();
    const first = storeWith(aProduct(), { storage });
    await first.dispatch('catalog/fetchProduct', { slug: 'aurora' });
    await first.dispatch('checkout/selectProduct', aProduct());
    await first.dispatch('checkout/updateDelivery', delivery);
    first.commit('payment/SET_CARD_TOKEN', 'tok_1');
    first.commit('checkout/SET_CARD_META', { brand: 'VISA', last4: '4242', installments: 1 });
    await first.dispatch('checkout/goToSummary');
    expect(first.state.checkout.step).toBe('summary');

    const api = fakeApi({
      getProduct: vi.fn().mockResolvedValue(aProduct({ stock: 0 })),
      quote: vi.fn().mockRejectedValue(anApiError(409, 'OUT_OF_STOCK', {}, 'Ya no hay copias')),
    });
    const second = aStore({ api, storage }).store;
    const { wrapper } = await renderWithStore(ProductView, {
      route: '/obras/aurora',
      store: second,
    });
    expect(second.state.checkout.step).toBe('details');
    await vi.waitFor(() => {
      const shown = [...document.body.querySelectorAll('[data-testid="quote-error"]')].at(-1);
      expect(shown?.textContent).toContain('No hay suficientes copias disponibles');
    });
    wrapper.unmount();
  });

  it('restore with payAttempted while the quote would fail with OUT_OF_STOCK replays createTransaction with the stored key and routes to the order', async () => {
    const storage = memoryStorage();
    const firstApi = fakeApi({
      getProduct: vi.fn().mockResolvedValue(aProduct()),
      createTransaction: vi.fn().mockReturnValue(new Promise(() => undefined)),
    });
    const first = aStore({ api: firstApi, storage }).store;
    await first.dispatch('catalog/fetchProduct', { slug: 'aurora' });
    await first.dispatch('checkout/selectProduct', aProduct());
    await first.dispatch('checkout/updateDelivery', delivery);
    first.commit('payment/SET_CARD_TOKEN', 'tok_1');
    first.commit('checkout/SET_CARD_META', { brand: 'VISA', last4: '4242', installments: 1 });
    await first.dispatch('checkout/goToSummary');
    first.commit('payment/SET_IDEMPOTENCY_KEY', 'k1');
    void first.dispatch('payment/pay');
    await vi.waitFor(() => expect(firstApi.createTransaction).toHaveBeenCalledTimes(1));

    const quote = vi.fn().mockRejectedValue(anApiError(409, 'OUT_OF_STOCK'));
    const createTransaction = vi.fn().mockResolvedValue(aTransactionView());
    const api = fakeApi({
      getProduct: vi.fn().mockResolvedValue(aProduct({ stock: 0 })),
      quote,
      createTransaction,
    });
    const second = aStore({ api, storage }).store;
    const { wrapper, router } = await renderWithStore(ProductView, {
      route: '/obras/aurora',
      store: second,
    });
    await vi.waitFor(() => expect(router.currentRoute.value.fullPath).toBe('/pedidos/t1'));
    expect(createTransaction).toHaveBeenCalledTimes(1);
    expect(createTransaction.mock.calls[0][1]).toBe('k1');
    expect(quote).not.toHaveBeenCalled();
    expect(second.state.checkout.step).toBe('result');
    wrapper.unmount();
  });

  it('restore with payAttempted still routes to the order when the shopper leaves during the replay', async () => {
    const storage = memoryStorage();
    const firstApi = fakeApi({
      getProduct: vi.fn().mockResolvedValue(aProduct()),
      createTransaction: vi.fn().mockReturnValue(new Promise(() => undefined)),
    });
    const first = aStore({ api: firstApi, storage }).store;
    await first.dispatch('catalog/fetchProduct', { slug: 'aurora' });
    await first.dispatch('checkout/selectProduct', aProduct());
    await first.dispatch('checkout/updateDelivery', delivery);
    first.commit('payment/SET_CARD_TOKEN', 'tok_1');
    first.commit('checkout/SET_CARD_META', { brand: 'VISA', last4: '4242', installments: 1 });
    await first.dispatch('checkout/goToSummary');
    first.commit('payment/SET_IDEMPOTENCY_KEY', 'k1');
    void first.dispatch('payment/pay');
    await vi.waitFor(() => expect(firstApi.createTransaction).toHaveBeenCalledTimes(1));

    let release: (view: ReturnType<typeof aTransactionView>) => void = () => undefined;
    const createTransaction = vi.fn().mockReturnValue(
      new Promise((resolve) => {
        release = resolve;
      }),
    );
    const api = fakeApi({
      getProduct: vi.fn().mockResolvedValue(aProduct({ stock: 0 })),
      quote: vi.fn().mockRejectedValue(anApiError(409, 'OUT_OF_STOCK')),
      createTransaction,
    });
    const second = aStore({ api, storage }).store;
    const { wrapper, router } = await renderWithStore(ProductView, {
      route: '/obras/aurora',
      store: second,
    });
    await vi.waitFor(() => expect(createTransaction).toHaveBeenCalledTimes(1));
    wrapper.unmount();
    await router.push('/');
    release(
      aTransactionView({
        status: 'APPROVED',
        items: [aTransactionItemView({ assignedCopies: [4] })],
      }),
    );
    await vi.waitFor(() => expect(router.currentRoute.value.fullPath).toBe('/pedidos/t1'));
  });

  describe('cancellation', () => {
    function pendingProducts() {
      const signals: Record<string, AbortSignal> = {};
      const releases: Record<string, (product: ReturnType<typeof aProduct>) => void> = {};
      const getProduct = vi.fn().mockImplementation(
        (slug: string, options?: { signal?: AbortSignal }) =>
          new Promise((resolve, reject) => {
            const signal = options?.signal as AbortSignal;
            signals[slug] = signal;
            releases[slug] = resolve;
            signal.addEventListener('abort', () => reject(new RequestAbortedError()));
          }),
      );
      return { getProduct, signals, releases };
    }

    it('changing the slug aborts the pending load and renders the second product', async () => {
      const { getProduct, signals, releases } = pendingProducts();
      const { store } = aStore({ api: fakeApi({ getProduct }) });
      const { wrapper, router } = await renderWithStore(ProductView, {
        route: '/obras/aurora',
        store,
      });
      expect(signals.aurora.aborted).toBe(false);
      await router.push('/obras/luna');
      await flushPromises();
      expect(signals.aurora.aborted).toBe(true);
      releases.luna(aProduct({ id: 'p2', slug: 'luna', name: 'Luna' }));
      await flushPromises();
      expect(wrapper.get('h1').text()).toBe('Luna');
      expect(store.state.catalog.notFound).toBe(false);
      expect(store.state.checkout.slug).toBe('luna');
    });

    it('unmounting aborts the pending load and skips the follow-up steps', async () => {
      const { getProduct, signals } = pendingProducts();
      const { store } = aStore({ api: fakeApi({ getProduct }) });
      const { wrapper } = await renderWithStore(ProductView, { route: '/obras/aurora', store });
      wrapper.unmount();
      await flushPromises();
      expect(signals.aurora.aborted).toBe(true);
      expect(store.state.checkout.productId).toBeNull();
      expect(store.state.catalog.notFound).toBe(false);
    });

    it('retry aborts a pending load before starting a new one', async () => {
      const { getProduct, signals } = pendingProducts();
      const { store } = aStore({ api: fakeApi({ getProduct }) });
      const { wrapper } = await renderWithStore(ProductView, { route: '/obras/aurora', store });
      store.commit('catalog/SET_STATUS', { status: 'error', error: 'falló' });
      await wrapper.vm.$nextTick();
      const first = signals.aurora;
      expect(first.aborted).toBe(false);
      await wrapper.get('[data-testid="retry"]').trigger('click');
      expect(getProduct).toHaveBeenCalledTimes(2);
      expect(first.aborted).toBe(true);
      expect(signals.aurora.aborted).toBe(false);
      wrapper.unmount();
      expect(signals.aurora.aborted).toBe(true);
    });
  });
});
