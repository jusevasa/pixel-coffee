import { aStore } from '@tests/support/factories/store.factory';
import { aTransactionView } from '@tests/support/factories/transaction-view.factory';
import { atCard, inCart } from '@tests/support/pay-flow.fixtures';
import { renderWithStore } from '@tests/support/render';
import { DOMWrapper, flushPromises, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import CartSheet from '@/components/cart/CartSheet.vue';
import OrderResult from '@/components/order/OrderResult.vue';
import ConfirmingPayment from '@/components/pay/ConfirmingPayment.vue';
import PayView from '@/views/PayView.vue';

const english = { deps: { languages: ['en-US'] } };
let mounted: VueWrapper | null = null;

describe('cart, checkout and order in English', () => {
  afterEach(() => {
    mounted?.unmount();
    mounted = null;
    document.body.innerHTML = '';
  });

  it('translates the cart sheet and its lines', async () => {
    const { store } = await inCart(english);
    const result = await renderWithStore(CartSheet, { store });
    mounted = result.wrapper;
    await store.dispatch('ui/openCart');
    await flushPromises();
    const body = new DOMWrapper(document.body);
    expect(body.text()).toContain('Your cart');
    expect(body.text()).toContain('Shipping and the fee are calculated at checkout');
    expect(body.find('[aria-label="Remove Aurora from the cart"]').exists()).toBe(true);
    expect(body.findAll('button').some((button) => button.text() === 'Keep shopping')).toBe(true);
  });

  it('translates the delivery step, its form and the order summary', async () => {
    const { store } = await inCart(english);
    const { wrapper } = await renderWithStore(PayView, { store, route: '/pago' });
    expect(wrapper.text()).toContain('Delivery');
    expect(wrapper.text()).toContain('Review and pay');
    expect(wrapper.text()).toContain('Full name');
    expect(wrapper.text()).toContain('Continue to card');
    expect(wrapper.text()).toContain('Your order');
    expect(wrapper.text()).toContain('Aurora');
  });

  it('translates the card step and the terms', async () => {
    const { store } = await atCard(english);
    const { wrapper } = await renderWithStore(PayView, { store, route: '/pago' });
    expect(wrapper.text()).toContain('Card number');
    expect(wrapper.text()).toContain('Name on card');
    expect(wrapper.text()).toContain('Review order');
    expect(wrapper.text()).toMatch(
      /I accept the\s+terms and conditions\s+and the\s+personal data authorization/,
    );
    expect(wrapper.find('[aria-label="Edit delivery"]').exists()).toBe(true);
  });

  it('translates an approved order', async () => {
    const { store } = aStore({ languages: ['en-US'] });
    const transaction = aTransactionView({ status: 'APPROVED', gatewayTransactionId: 'gw-1' });
    store.commit('payment/ADOPT_TRANSACTION', transaction.id);
    store.commit('payment/SET_STATUS', transaction.status);
    store.commit('payment/SET_TRANSACTION', transaction);
    store.commit('payment/SET_POLLING', 'idle');
    const { wrapper } = await renderWithStore(OrderResult, {
      store,
      route: '/pedidos/t1',
      props: { orderId: 't1' },
    });
    expect(wrapper.get('h1').text()).toBe('Payment approved!');
    expect(wrapper.text()).toContain('Estimated delivery');
    expect(wrapper.text()).toContain('Payment ref.');
  });

  it('translates the confirming payment panel', async () => {
    const { store } = aStore({ languages: ['en-US'] });
    const { wrapper } = await renderWithStore(ConfirmingPayment, { store });
    expect(wrapper.get('h1').text()).toBe("We're confirming your previous payment");
  });
});
