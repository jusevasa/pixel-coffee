import { aProduct } from '@tests/support/factories/product.factory';
import { aQuote } from '@tests/support/factories/quote.factory';
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import OrderSummary from '@/components/pay/OrderSummary.vue';
import { cartSummaryLines } from '@/domain/order/summary-lines';

const lines = cartSummaryLines([
  { product: aProduct(), quantity: 2, subtotalInCents: 18000000 },
  { product: aProduct({ id: 'p2', name: 'Brisa' }), quantity: 1, subtotalInCents: 5000000 },
]);

describe('OrderSummary', () => {
  it('lists every line with the subtotal and the base fee, no shipping or total without a quote', () => {
    const wrapper = mount(OrderSummary, {
      props: { lines, amounts: null, baseFeeInCents: 500000 },
    });
    expect(wrapper.get('h2').text()).toBe('Tu pedido');
    expect(wrapper.text()).toContain('Aurora × 2');
    expect(wrapper.text()).toContain('$180.000');
    expect(wrapper.text()).toContain('Brisa × 1');
    expect(wrapper.text()).toContain('Subtotal');
    expect(wrapper.text()).toContain('$230.000');
    expect(wrapper.text()).toContain('Tarifa base');
    expect(wrapper.text()).toContain('$5.000');
    expect(wrapper.text()).not.toContain('Envío');
    expect(wrapper.text()).not.toContain('Total');
  });

  it('shows the shipping city and the total with a quote', () => {
    const wrapper = mount(OrderSummary, { props: { lines, amounts: aQuote() } });
    expect(wrapper.text()).toContain('Envío · Bogotá');
    expect(wrapper.text()).toContain('$10.000');
    expect(wrapper.text()).toContain('Total');
    expect(wrapper.text()).toContain('$105.000');
  });

  it('omits the base fee value when it is unknown', () => {
    const wrapper = mount(OrderSummary, { props: { lines, amounts: null } });
    expect(wrapper.text()).not.toContain('Tarifa base');
  });
});
