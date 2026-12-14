import { aProduct } from '@tests/support/factories/product.factory';
import { renderWithStore } from '@tests/support/render';
import { describe, expect, it } from 'vitest';
import ProductCard from '@/components/catalog/ProductCard.vue';
import type { Product } from '@/services/types/product';

async function render(product: Product) {
  const { wrapper } = await renderWithStore(ProductCard, { props: { product } });
  return wrapper;
}

describe('ProductCard', () => {
  it('grays out the image of a sold out product', async () => {
    const wrapper = await render(aProduct({ stock: 0 }));
    expect(wrapper.get('img').classes()).toContain('grayscale');
  });

  it('keeps the image in color while there is stock', async () => {
    const wrapper = await render(aProduct({ stock: 5 }));
    expect(wrapper.get('img').classes()).not.toContain('grayscale');
  });

  it('highlights the stock text when few copies are left', async () => {
    const wrapper = await render(aProduct({ stock: 2, editionSize: 25 }));
    const label = wrapper.get('span.text-xs');
    expect(label.text()).toBe('¡Últimas 2!');
    expect(label.classes()).toContain('text-terracotta');
    expect(label.classes()).toContain('font-semibold');
  });

  it('mutes the stock text when many copies are left', async () => {
    const wrapper = await render(aProduct({ stock: 7, editionSize: 10 }));
    const label = wrapper.get('span.text-xs');
    expect(label.text()).toBe('Quedan 7');
    expect(label.classes()).toContain('text-coffee/70');
    expect(label.classes()).not.toContain('text-terracotta');
  });
});
