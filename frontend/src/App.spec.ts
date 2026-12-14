import { describe, expect, it } from 'vitest';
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
    const { wrapper } = await renderWithStore(App, { route: '/pedidos/123' });
    expect(wrapper.find('h1').text()).toBe('Pedido');
  });

  it('renders the not found view with a link home', async () => {
    const { wrapper } = await renderWithStore(App, { route: '/cualquier/cosa' });
    expect(wrapper.find('h1').text()).toBe('Esta página no existe');
    expect(wrapper.find('main a').attributes('href')).toBe('/');
  });
});
