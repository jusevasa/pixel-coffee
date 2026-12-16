import { inCart } from '@tests/support/pay-flow.fixtures';
import { renderWithStore } from '@tests/support/render';
import { flushPromises } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import App from '@/App.vue';

describe('App page head and focus', () => {
  it('names each page in the document title and keeps private ones out of the index', async () => {
    const robots = () =>
      document.head.querySelector('meta[name="robots"]')?.getAttribute('content');
    await renderWithStore(App, { route: '/' });
    expect(document.title).toBe('Pixel Coffee — Láminas de café en pixel art');
    expect(robots()).toBeUndefined();

    await renderWithStore(App, { route: '/obras/aurora' });
    expect(document.title).toBe('Aurora — Lámina en pixel art | Pixel Coffee');
    expect(document.head.querySelector('script[type="application/ld+json"]')).not.toBeNull();

    const { store } = await inCart();
    await renderWithStore(App, { route: '/pago', store });
    expect(document.title).toBe('Pago | Pixel Coffee');
    expect(robots()).toBe('noindex');
    expect(document.head.querySelector('script[type="application/ld+json"]')).toBeNull();

    await renderWithStore(App, { route: '/no-existe' });
    expect(document.title).toBe('Página no encontrada | Pixel Coffee');
  });

  it('gives the pay page a heading', async () => {
    const { store } = await inCart();
    const { wrapper } = await renderWithStore(App, { route: '/pago', store });
    expect(wrapper.get('main h1').text()).toBe('Pago');
  });

  it('offers a skip link that moves focus to the page heading', async () => {
    const { wrapper } = await renderWithStore(App, { route: '/', attach: true });
    const skip = wrapper.get('a[href="#contenido"]');
    expect(skip.text()).toBe('Saltar al contenido');
    await skip.trigger('click');
    expect(document.activeElement?.textContent).toBe('Café en píxeles, para tu pared');
    wrapper.unmount();
  });

  it('moves focus to the new page heading after navigating', async () => {
    const { wrapper, router } = await renderWithStore(App, { route: '/', attach: true });
    await router.push('/obras/aurora');
    await flushPromises();
    expect(document.activeElement?.textContent).toBe('Aurora');
    wrapper.unmount();
  });

  it('labels the way back to the collection as breadcrumbs', async () => {
    const { wrapper } = await renderWithStore(App, { route: '/obras/aurora' });
    const nav = wrapper.get('nav[aria-label="Migas de pan"]');
    expect(nav.get('a').text()).toBe('‹ Colección');
    expect(nav.get('[aria-hidden="true"]').text()).toBe('‹');
  });
});
