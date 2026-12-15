import { fakeApi } from '@tests/support/factories/api.fake';
import { aStore } from '@tests/support/factories/store.factory';
import { aTransactionView } from '@tests/support/factories/transaction-view.factory';
import { inCart } from '@tests/support/pay-flow.fixtures';
import { renderWithStore } from '@tests/support/render';
import { describe, expect, it, vi } from 'vitest';
import App from '@/App.vue';
import { Toaster } from '@/components/ui/sonner';

describe('App', () => {
  it('renders the header and the collection view', async () => {
    const { wrapper } = await renderWithStore(App, { route: '/' });
    expect(wrapper.text()).toContain('Pixel Coffee');
    expect(wrapper.find('h1').text()).toBe('Ilustraciones curiosas de café');
  });

  it('renders the catalog when the payment config fails', async () => {
    const { store } = aStore({ paymentConfig: vi.fn().mockRejectedValue(new Error('down')) });
    const { wrapper } = await renderWithStore(App, { route: '/', store });
    expect(wrapper.find('h1').text()).toBe('Ilustraciones curiosas de café');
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
    expect(wrapper.text()).not.toContain('Colección');
    const normal = await renderWithStore(App, { route: '/' });
    expect(normal.wrapper.text()).toContain('Colección');
    expect(normal.wrapper.text()).not.toContain('Pago seguro');
  });

  it('renders the not found view with a link home', async () => {
    const { wrapper } = await renderWithStore(App, { route: '/cualquier/cosa' });
    expect(wrapper.find('h1').text()).toBe('Esta página no existe');
    expect(wrapper.find('main a').attributes('href')).toBe('/');
  });
});
