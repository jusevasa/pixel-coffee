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

  it('drops the shadow transition under reduced motion', async () => {
    const wrapper = await render(aProduct());
    expect(wrapper.classes()).toContain('motion-reduce:transition-none');
  });

  it('fades the image of a sold out product', async () => {
    const wrapper = await render(aProduct({ stock: 0 }));
    expect(wrapper.get('img').classes()).toContain('opacity-60');
  });

  it('uses the compact sizes', async () => {
    const wrapper = await render(aProduct());
    expect(wrapper.get('a > div:last-child').classes()).toContain('p-2');
    const name = wrapper.get('span.truncate');
    expect(name.classes()).toEqual(expect.arrayContaining(['text-xs', 'font-semibold']));
    expect(wrapper.get('span.font-pixel').classes()).toContain('text-xs');
  });

  it('keeps the image in color while there is stock', async () => {
    const wrapper = await render(aProduct({ stock: 5 }));
    expect(wrapper.get('img').classes()).not.toContain('grayscale');
  });

  it('highlights the stock text when few copies are left', async () => {
    const wrapper = await render(aProduct({ stock: 2, editionSize: 25 }));
    const label = wrapper.get('span.text-\\[10px\\]:not(.absolute)');
    expect(label.text()).toBe('¡Últimas 2!');
    expect(label.classes()).toContain('text-terracotta');
    expect(label.classes()).toContain('font-semibold');
  });

  it('mutes the stock text when many copies are left', async () => {
    const wrapper = await render(aProduct({ stock: 7, editionSize: 10 }));
    const label = wrapper.get('span.text-\\[10px\\]:not(.absolute)');
    expect(label.text()).toBe('Quedan 7');
    expect(label.classes()).toContain('text-coffee/70');
    expect(label.classes()).not.toContain('text-terracotta');
  });

  it('lifts the card on hover with the lifted hard shadow', async () => {
    const wrapper = await render(aProduct());
    const link = wrapper.get('a').classes();
    expect(link).toContain('group');
    expect(link).toContain('motion-safe:hover:-translate-x-0.75');
    expect(link).toContain('motion-safe:hover:-translate-y-0.75');
    expect(link).toContain('hover:shadow-hard-lift');
  });

  it('lifts the card on keyboard focus with the lifted hard shadow', async () => {
    const wrapper = await render(aProduct());
    const link = wrapper.get('a').classes();
    expect(link).toContain('motion-safe:focus-visible:-translate-x-0.75');
    expect(link).toContain('motion-safe:focus-visible:-translate-y-0.75');
    expect(link).toContain('focus-visible:shadow-hard-lift');
  });

  it('animates the card in three steps', async () => {
    const wrapper = await render(aProduct());
    const link = wrapper.get('a').classes();
    expect(link).toContain('ease-[steps(3)]');
    expect(link).toContain('transition-[translate,box-shadow]');
    expect(link).toContain('duration-150');
  });

  it('zooms the illustration inside a frame that clips it on hover and focus', async () => {
    const wrapper = await render(aProduct());
    const frame = wrapper.get('img').element.parentElement;
    expect(frame?.classList).toContain('overflow-hidden');
    expect(frame?.classList).toContain('border-b-2');
    expect(frame?.classList).toContain('border-border');
    const img = wrapper.get('img').classes();
    expect(img).not.toContain('border-b-2');
    expect(img).toContain('motion-safe:group-hover:scale-108');
    expect(img).toContain('motion-safe:group-focus-visible:scale-108');
    expect(img).toContain('transition-transform');
    expect(img).toContain('duration-150');
    expect(img).toContain('ease-[steps(3)]');
  });
});
