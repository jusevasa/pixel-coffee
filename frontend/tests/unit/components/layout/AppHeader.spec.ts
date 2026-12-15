import { aStore } from '@tests/support/factories/store.factory';
import { inCart } from '@tests/support/pay-flow.fixtures';
import { renderWithStore } from '@tests/support/render';
import { describe, expect, it } from 'vitest';
import AppHeader from '@/components/layout/AppHeader.vue';

describe('AppHeader', () => {
  it('links the logo and the collection to the home page', async () => {
    const { wrapper } = await renderWithStore(AppHeader);
    const links = wrapper.findAll('a[href="/"]');
    expect(links.length).toBeGreaterThanOrEqual(2);
    expect(wrapper.text()).toContain('Pixel Coffee');
    expect(wrapper.text()).toContain('Colección');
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
