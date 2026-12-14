import { flushPromises } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { anApiError, aProduct, aQuote, aStore, fakeApi, memoryStorage } from '@/test/factories';
import { renderWithStore } from '@/test/render';
import ProductView from './ProductView.vue';

const toast = vi.hoisted(() => vi.fn());
vi.mock('vue-sonner', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-sonner')>()),
  toast,
}));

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
    await first.dispatch('catalog/fetchProduct', 'aurora');
    await first.dispatch('checkout/selectProduct', aProduct());
    await first.dispatch('checkout/startDetails');

    const second = storeWith(aProduct(), { storage });
    expect(second.state.ui.detailsOpen).toBe(false);
    await renderWithStore(ProductView, { route: '/obras/aurora', store: second });
    expect(second.state.checkout.step).toBe('details');
    expect(second.state.ui.detailsOpen).toBe(true);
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
});
