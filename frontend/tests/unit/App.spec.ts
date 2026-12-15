import { fakeApi } from '@tests/support/factories/api.fake';
import { aProduct } from '@tests/support/factories/product.factory';
import { aStore } from '@tests/support/factories/store.factory';
import { aTransactionView } from '@tests/support/factories/transaction-view.factory';
import { inCart } from '@tests/support/pay-flow.fixtures';
import { renderWithStore } from '@tests/support/render';
import { flushPromises } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '@/App.vue';
import { Toaster } from '@/components/ui/sonner';

const toast = vi.hoisted(() => vi.fn());
vi.mock('vue-sonner', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-sonner')>()),
  toast,
}));

describe('App', () => {
  beforeEach(() => {
    toast.mockReset();
  });

  it('renders the header and the collection view', async () => {
    const { wrapper } = await renderWithStore(App, { route: '/' });
    expect(wrapper.text()).toContain('Pixel Coffee');
    expect(wrapper.find('h1').text()).toBe('Café en píxeles, para tu pared');
  });

  it('renders the catalog when the payment config fails', async () => {
    const { store } = aStore({ paymentConfig: vi.fn().mockRejectedValue(new Error('down')) });
    const { wrapper } = await renderWithStore(App, { route: '/', store });
    expect(wrapper.find('h1').text()).toBe('Café en píxeles, para tu pared');
    expect(wrapper.text()).toContain('Aurora');
  });

  it('renders the product view', async () => {
    const { wrapper } = await renderWithStore(App, { route: '/obras/aurora' });
    expect(wrapper.find('h1').text()).toBe('Aurora');
  });

  it('renders the order view', async () => {
    const getTransaction = vi
      .fn()
      .mockResolvedValue(aTransactionView({ id: '123', status: 'EXPIRED' }));
    const { store } = aStore({ api: fakeApi({ getTransaction }) });
    const { wrapper } = await renderWithStore(App, { route: '/pedidos/123', store });
    expect(wrapper.find('h1').text()).toBe('La reserva venció');
  });

  it('shows the notices at the top center so they never cover the pay bar', async () => {
    const { wrapper } = await renderWithStore(App, { route: '/' });
    expect(wrapper.findComponent(Toaster).props('position')).toBe('top-center');
  });

  it('swaps the header for the secure payment header on the pay page', async () => {
    const { store } = await inCart();
    const { wrapper } = await renderWithStore(App, { route: '/pago', store });
    expect(wrapper.text()).toContain('Pago seguro');
    expect(wrapper.find('[data-testid="header-search"]').exists()).toBe(false);
    const normal = await renderWithStore(App, { route: '/' });
    expect(normal.wrapper.find('[data-testid="header-search"]').exists()).toBe(true);
    expect(normal.wrapper.find('[data-testid="ticker-track"]').exists()).toBe(true);
  });

  it('renders the not found view with a link home', async () => {
    const { wrapper } = await renderWithStore(App, { route: '/cualquier/cosa' });
    expect(wrapper.find('h1').text()).toBe('Esta página no existe');
    expect(wrapper.find('main a').attributes('href')).toBe('/');
  });

  it('renders the cart button in the main header and none in the pay header', async () => {
    const { wrapper } = await renderWithStore(App, { route: '/' });
    expect(wrapper.findAll('[data-testid="cart-button"]')).toHaveLength(1);
    const { store } = await inCart();
    const pay = await renderWithStore(App, { route: '/pago', store });
    expect(pay.wrapper.find('[data-testid="cart-button"]').exists()).toBe(false);
  });

  it('reconciles the cart with a toast once the catalog is listed', async () => {
    const { store } = aStore();
    store.commit('catalog/SET_PRODUCTS', [aProduct()]);
    await store.dispatch('cart/add', { productId: 'p1', quantity: 1 });
    store.commit('catalog/SET_PRODUCTS', [aProduct({ stock: 0 })]);
    await renderWithStore(App, { route: '/', store });
    expect(toast).toHaveBeenCalledWith('Ajustamos tu carrito: Aurora se agotó.');
    expect(store.state.cart.items).toEqual([]);
  });

  it('does not toast when reconcile changes nothing', async () => {
    const { store } = await inCart();
    await renderWithStore(App, { route: '/', store });
    expect(toast).not.toHaveBeenCalled();
  });

  it('fetches the catalog when the cart opens before it has loaded', async () => {
    const listProducts = vi.fn().mockResolvedValue([aProduct()]);
    const { store } = aStore({ api: fakeApi({ listProducts }) });
    await renderWithStore(App, { route: '/pedidos/123', store });
    listProducts.mockClear();
    expect(store.state.catalog.listed).toBe(false);
    await store.dispatch('ui/openCart');
    await flushPromises();
    expect(listProducts).toHaveBeenCalledTimes(1);
  });
});
