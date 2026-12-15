import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import BusyButton from '@/components/checkout/BusyButton.vue';

function render(busy: boolean) {
  return mount(BusyButton, {
    props: { busy, busyLabel: 'Procesando…' },
    slots: { default: 'Pagar $1.000' },
  });
}

describe('BusyButton', () => {
  it('is disabled, aria-busy and shows the progress while busy', () => {
    const wrapper = render(true);
    const button = wrapper.get('button');
    expect(button.attributes('disabled')).toBeDefined();
    expect(button.attributes('aria-busy')).toBe('true');
    expect(button.text()).toBe('Procesando…');
    expect(button.find('[aria-hidden="true"]').exists()).toBe(true);
    expect(button.classes()).toContain('disabled:bg-primary');
    expect(button.classes()).toContain('disabled:shadow-hard');
    expect(button.classes()).not.toContain('disabled:shadow-none');
  });

  it('emits no click while busy', async () => {
    const wrapper = render(true);
    await wrapper.get('button').trigger('click');
    expect(wrapper.emitted('click')).toBeUndefined();
  });

  it('shows the slot and emits click once when idle', async () => {
    const wrapper = render(false);
    const button = wrapper.get('button');
    expect(button.attributes('aria-busy')).toBeUndefined();
    expect(button.attributes('disabled')).toBeUndefined();
    expect(button.text()).toBe('Pagar $1.000');
    expect(button.find('[aria-hidden="true"]').exists()).toBe(false);
    await button.trigger('click');
    expect(wrapper.emitted('click')).toHaveLength(1);
  });

  it('stays disabled when disabled is passed and it is not busy', () => {
    const wrapper = mount(BusyButton, {
      props: { busy: false, busyLabel: 'x' },
      attrs: { disabled: true },
      slots: { default: 'Ir' },
    });
    expect(wrapper.get('button').attributes('disabled')).toBeDefined();
  });
});
