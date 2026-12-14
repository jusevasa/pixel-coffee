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

  it('opens the shipping dialog with the base fee and the cities', async () => {
    const { wrapper, store } = await renderWithStore(AppHeader);
    const shipping = wrapper.findAll('button').find((button) => button.text() === 'Envíos');
    await shipping?.trigger('click');
    expect(store.state.ui.shippingOpen).toBe(true);
    await new Promise((resolve) => setTimeout(resolve, 0));
    const body = document.body.textContent ?? '';
    expect(body).toContain('Tarifa base $5.000');
    expect(body).toContain('Bogotá');
    expect(body).toContain('$10.000');
    expect(body).toContain('Medellín');
    expect(body).toContain('$12.000');
  });
});
