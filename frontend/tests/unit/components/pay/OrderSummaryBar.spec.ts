import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import OrderSummaryBar from '@/components/pay/OrderSummaryBar.vue';

describe('OrderSummaryBar', () => {
  it('reads the order total and toggles the summary', async () => {
    const wrapper = mount(OrderSummaryBar, { props: { totalInCents: 10500000, open: false } });
    const button = wrapper.get('button');
    expect(button.text()).toContain('Tu pedido · $105.000');
    expect(button.attributes('aria-expanded')).toBe('false');
    await button.trigger('click');
    expect(wrapper.emitted('toggle')).toHaveLength(1);
  });

  it('reflects the open state', () => {
    const wrapper = mount(OrderSummaryBar, { props: { totalInCents: 100, open: true } });
    expect(wrapper.get('button').attributes('aria-expanded')).toBe('true');
  });
});
