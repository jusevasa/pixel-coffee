import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import OrderSummaryBar from '@/components/pay/OrderSummaryBar.vue';

describe('OrderSummaryBar', () => {
  it('reads the order total and toggles the summary', async () => {
    const wrapper = mount(OrderSummaryBar, {
      props: { totalInCents: 10500000, open: false, controls: 'summary' },
    });
    const button = wrapper.get('button');
    expect(button.text()).toContain('Tu pedido · $105.000');
    expect(button.attributes('aria-expanded')).toBe('false');
    expect(button.attributes('aria-controls')).toBe('summary');
    await button.trigger('click');
    expect(wrapper.emitted('toggle')).toHaveLength(1);
  });

  it('reflects the open state', () => {
    const wrapper = mount(OrderSummaryBar, {
      props: { totalInCents: 100, open: true, controls: 'summary' },
    });
    expect(wrapper.get('button').attributes('aria-expanded')).toBe('true');
  });
});
