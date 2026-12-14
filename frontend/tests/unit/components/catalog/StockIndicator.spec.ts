import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import StockIndicator from '@/components/catalog/StockIndicator.vue';

function render(stock: number, editionSize: number) {
  return mount(StockIndicator, { props: { stock, editionSize } });
}

describe('StockIndicator', () => {
  it('renders filled squares and the label', () => {
    const wrapper = render(7, 10);
    expect(wrapper.findAll('[data-filled="true"]')).toHaveLength(7);
    expect(wrapper.findAll('[data-square]')).toHaveLength(10);
    expect(wrapper.text()).toContain('Quedan 7 de 10');
    expect(wrapper.attributes('role')).toBe('img');
    expect(wrapper.attributes('aria-label')).toBe('Quedan 7 de 10');
  });

  it('uses the low tone for the last copies', () => {
    const wrapper = render(2, 25);
    expect(wrapper.attributes('data-tone')).toBe('low');
    expect(wrapper.classes()).toContain('text-terracotta');
    expect(wrapper.text()).toContain('¡Últimas 2!');
  });

  it('shows sold out with no filled squares', () => {
    const wrapper = render(0, 25);
    expect(wrapper.text()).toContain('Agotada');
    expect(wrapper.findAll('[data-filled="true"]')).toHaveLength(0);
    expect(wrapper.attributes('aria-label')).toBe('Agotada');
  });

  it('styles filled squares with the current color and empty ones as transparent', () => {
    const wrapper = render(3, 5);
    for (const square of wrapper.findAll('[data-filled="true"]')) {
      expect(square.classes()).toContain('bg-current');
    }
    for (const square of wrapper.findAll('[data-filled="false"]')) {
      expect(square.classes()).toContain('bg-transparent');
    }
    expect(wrapper.findAll('[data-filled="true"]')).toHaveLength(3);
    expect(wrapper.findAll('[data-filled="false"]')).toHaveLength(2);
  });
});
