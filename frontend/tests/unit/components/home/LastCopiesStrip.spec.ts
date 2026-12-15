import { aProduct } from '@tests/support/factories/product.factory';
import { renderWithStore } from '@tests/support/render';
import { describe, expect, it } from 'vitest';
import LastCopiesStrip from '@/components/home/LastCopiesStrip.vue';

describe('LastCopiesStrip', () => {
  it('names the section and links each work with its copies left', async () => {
    const products = [
      aProduct({ id: 'a', slug: 'moka-cohete', name: 'Moka cohete', stock: 1 }),
      aProduct({ id: 'b', slug: 'grano-vueltiao', name: 'Grano vueltiao', stock: 2 }),
    ];
    const { wrapper } = await renderWithStore(LastCopiesStrip, { props: { products } });
    const region = wrapper.get('section');
    const label = wrapper.get(`#${region.attributes('aria-labelledby')}`);
    expect(label.text()).toBe('¡Últimas copias!');
    const links = wrapper.findAll('a');
    expect(links.map((link) => link.text())).toEqual([
      'Moka cohete · queda 1',
      'Grano vueltiao · quedan 2',
    ]);
    expect(links.map((link) => link.attributes('href'))).toEqual([
      '/obras/moka-cohete',
      '/obras/grano-vueltiao',
    ]);
  });
});
