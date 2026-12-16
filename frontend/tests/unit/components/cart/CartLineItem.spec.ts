import { aProduct } from '@tests/support/factories/product.factory';
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import CartLineItem from '@/components/cart/CartLineItem.vue';
import type { CartLine } from '@/domain/cart/cart-line';

function lineOf(quantity = 2, stock = 5): CartLine {
  const product = aProduct({ stock });
  return { product, quantity, subtotalInCents: product.priceInCents * quantity };
}

function render(line = lineOf(), cap = 5, frozen = false) {
  return mount(CartLineItem, { props: { line, cap, frozen } });
}

describe('CartLineItem', () => {
  it('shows the thumbnail, the name and the unit price', () => {
    const wrapper = render();
    const image = wrapper.get('img');
    expect(image.attributes('src')).toBe('/media/products/aurora.v1.webp');
    expect(image.attributes('alt')).toBe('');
    expect(image.attributes('width')).toBeDefined();
    expect(image.attributes('height')).toBeDefined();
    expect(image.attributes('loading')).toBe('lazy');
    expect(wrapper.text()).toContain('Aurora');
    expect(wrapper.text()).toContain('$90.000');
  });

  it('bounds the stepper by the cap and emits the new quantity', async () => {
    const wrapper = render(lineOf(2), 3);
    await wrapper.get('[aria-label^="Agregar una copia de "]').trigger('click');
    expect(wrapper.emitted('update:quantity')).toEqual([[3]]);
    const atCap = render(lineOf(3), 3);
    expect(atCap.get('[aria-label^="Agregar una copia de "]').attributes('disabled')).toBeDefined();
  });

  it('emits remove from Quitar', async () => {
    const wrapper = render();
    const remove = wrapper.findAll('button').find((button) => button.text() === 'Quitar');
    await remove?.trigger('click');
    expect(wrapper.emitted('remove')).toHaveLength(1);
  });

  it('warns with the last copies notice only when stock is low', () => {
    expect(render(lineOf(1, 2)).text()).toContain('¡Últimas 2!');
    expect(render(lineOf(1, 5)).text()).not.toContain('Últimas');
  });

  it('disables the stepper and Quitar while frozen', () => {
    const wrapper = render(lineOf(2), 5, true);
    expect(
      wrapper.get('[aria-label^="Agregar una copia de "]').attributes('disabled'),
    ).toBeDefined();
    expect(
      wrapper.get('[aria-label^="Quitar una copia de "]').attributes('disabled'),
    ).toBeDefined();
    const remove = wrapper.findAll('button').find((button) => button.text() === 'Quitar');
    expect(remove?.attributes('disabled')).toBeDefined();
  });
});

describe('CartLineItem labels', () => {
  it('names the work in the remove button and the stepper', () => {
    const wrapper = render();
    const remove = wrapper.findAll('button').find((button) => button.text() === 'Quitar');
    expect(remove?.attributes('aria-label')).toBe('Quitar Aurora del carrito');
    expect(wrapper.get('[role="group"]').attributes('aria-label')).toBe('Cantidad de Aurora');
  });
});
