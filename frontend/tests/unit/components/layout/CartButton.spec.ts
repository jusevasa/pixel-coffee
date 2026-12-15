import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import CartButton from '@/components/layout/CartButton.vue';

describe('CartButton', () => {
  it.each([
    [0, 'Carrito vacío'],
    [1, 'Carrito, 1 copia'],
    [4, 'Carrito, 4 copias'],
  ])('names the button for %i copies', (count, name) => {
    const wrapper = mount(CartButton, { props: { count } });
    expect(wrapper.get('button').attributes('aria-label')).toBe(name);
  });

  it('shows the count badge only when there are copies', () => {
    expect(
      mount(CartButton, { props: { count: 0 } })
        .find('[data-testid="cart-count"]')
        .exists(),
    ).toBe(false);
    const wrapper = mount(CartButton, { props: { count: 12 } });
    expect(wrapper.get('[data-testid="cart-count"]').text()).toBe('12');
  });

  it('emits open on click', async () => {
    const wrapper = mount(CartButton, { props: { count: 1 } });
    await wrapper.get('button').trigger('click');
    expect(wrapper.emitted('open')).toHaveLength(1);
  });
});
