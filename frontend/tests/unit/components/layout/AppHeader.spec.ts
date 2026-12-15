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
});
