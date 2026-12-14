import { describe, expect, it, vi } from 'vitest';
import { Toaster } from '@/components/ui/sonner';
import { aStore, aTransactionView, fakeApi } from '@/test/factories';
import { renderWithStore } from '@/test/render';
import App from './App.vue';

describe('App', () => {
  it('renders the header and the collection view', async () => {
    const { wrapper } = await renderWithStore(App, { route: '/' });
    expect(wrapper.text()).toContain('Pixel Coffee');
    expect(wrapper.find('h1').text()).toBe('Ilustraciones curiosas de café');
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

  it('renders the not found view with a link home', async () => {
    const { wrapper } = await renderWithStore(App, { route: '/cualquier/cosa' });
    expect(wrapper.find('h1').text()).toBe('Esta página no existe');
    expect(wrapper.find('main a').attributes('href')).toBe('/');
  });
});
