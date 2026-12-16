import { aStore } from '@tests/support/factories/store.factory';
import { inCart } from '@tests/support/pay-flow.fixtures';
import { renderWithStore } from '@tests/support/render';
import { describe, expect, it } from 'vitest';
import AppHeader from '@/components/layout/AppHeader.vue';

describe('AppHeader', () => {
  it('renders the ticker, the logo link, the search and the cart button', async () => {
    const { wrapper } = await renderWithStore(AppHeader);
    expect(wrapper.text()).toContain('Copias numeradas');
    const logo = wrapper.get('a[href="/"]');
    expect(logo.attributes('aria-label')).toBe('Pixel Coffee, ir a la colección');
    expect(wrapper.find('[data-testid="header-search"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="cart-button"]').exists()).toBe(true);
  });

  it('holds the language switch', async () => {
    const { wrapper } = await renderWithStore(AppHeader);
    expect(wrapper.find('[data-testid="locale-switch"]').exists()).toBe(true);
  });

  it('has no collection link', async () => {
    const { wrapper } = await renderWithStore(AppHeader);
    const links = wrapper.findAll('a').filter((link) => link.text() === 'Colección');
    expect(links).toHaveLength(0);
  });

  it('has no shipping button', async () => {
    const { wrapper } = await renderWithStore(AppHeader);
    const shipping = wrapper.findAll('button').find((button) => button.text() === 'Envíos');
    expect(shipping).toBeUndefined();
    expect(wrapper.text()).not.toContain('Envíos');
  });

  it('shows an empty cart button that opens the cart', async () => {
    const { store } = aStore();
    const { wrapper } = await renderWithStore(AppHeader, { store });
    const button = wrapper.get('[data-testid="cart-button"]');
    expect(button.attributes('aria-label')).toBe('Carrito vacío');
    await button.trigger('click');
    expect(store.state.ui.cartOpen).toBe(true);
  });

  it('shows the total copies in the cart button', async () => {
    const { store } = await inCart({ items: [{ productId: 'p1', quantity: 3 }] });
    const { wrapper } = await renderWithStore(AppHeader, { store });
    const button = wrapper.get('[data-testid="cart-button"]');
    expect(button.attributes('aria-label')).toBe('Carrito, 3 copias');
    expect(button.text()).toContain('3');
  });
});
