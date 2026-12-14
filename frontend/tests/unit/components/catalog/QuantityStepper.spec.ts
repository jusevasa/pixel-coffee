import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import QuantityStepper from '@/components/catalog/QuantityStepper.vue';

function render(modelValue: number, max: number, disabled = false) {
  return mount(QuantityStepper, { props: { modelValue, max, disabled } });
}

describe('QuantityStepper', () => {
  it('never goes below 1 or above max', async () => {
    const atMin = render(1, 3);
    expect(atMin.get('[aria-label="Quitar una"]').attributes('disabled')).toBeDefined();
    await atMin.get('[aria-label="Quitar una"]').trigger('click');
    expect(atMin.emitted('update:modelValue')).toBeUndefined();
    await atMin.get('[aria-label="Agregar una"]').trigger('click');
    expect(atMin.emitted('update:modelValue')).toEqual([[2]]);

    const atMax = render(3, 3);
    expect(atMax.get('[aria-label="Agregar una"]').attributes('disabled')).toBeDefined();
    await atMax.get('[aria-label="Agregar una"]').trigger('click');
    expect(atMax.emitted('update:modelValue')).toBeUndefined();
    await atMax.get('[aria-label="Quitar una"]').trigger('click');
    expect(atMax.emitted('update:modelValue')).toEqual([[2]]);
    expect(atMax.get('[aria-live="polite"]').text()).toBe('3');
  });

  it('is disabled when max is 0', () => {
    const wrapper = render(1, 0);
    expect(wrapper.get('[aria-label="Quitar una"]').attributes('disabled')).toBeDefined();
    expect(wrapper.get('[aria-label="Agregar una"]').attributes('disabled')).toBeDefined();
  });

  it('is disabled when the disabled prop is set', () => {
    const wrapper = render(2, 5, true);
    expect(wrapper.get('[aria-label="Quitar una"]').attributes('disabled')).toBeDefined();
    expect(wrapper.get('[aria-label="Agregar una"]').attributes('disabled')).toBeDefined();
  });
});
