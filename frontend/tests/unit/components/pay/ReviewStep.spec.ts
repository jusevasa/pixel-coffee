import { fakeApi } from '@tests/support/factories/api.fake';
import { aTransactionView } from '@tests/support/factories/transaction-view.factory';
import { atReview } from '@tests/support/pay-flow.fixtures';
import { renderWithStore } from '@tests/support/render';
import { flushPromises } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import ReviewStep from '@/components/pay/ReviewStep.vue';

async function review(
  createTransaction = vi.fn().mockResolvedValue(aTransactionView({ id: 't7' })),
) {
  const ctx = await atReview({ deps: { api: fakeApi({ createTransaction }) } });
  const rendered = await renderWithStore(ReviewStep, { store: ctx.store });
  return { ...ctx, ...rendered, createTransaction };
}

describe('ReviewStep', () => {
  it('shows the works, the delivery, the card and the total', async () => {
    const { wrapper } = await review();
    const text = wrapper.text();
    expect(text).toContain('Aurora × 2');
    expect(text).toContain('Calle 1 # 2-3, Bogotá');
    expect(text).toContain('VISA •••• 4242 · 3 cuotas');
    expect(text).toContain('Total');
    expect(text).toContain('$105.000');
  });

  it('pays the fresh total and goes to the order as soon as there is an id', async () => {
    const { wrapper, router, createTransaction } = await review();
    const pay = wrapper.get('[data-testid="pay"]');
    expect(pay.text()).toBe('Pagar $105.000');
    await pay.trigger('click');
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('order'));
    expect(createTransaction).toHaveBeenCalledTimes(1);
    expect(router.currentRoute.value.params.id).toBe('t7');
  });

  it('shows the payment error and stays when paying fails', async () => {
    const { wrapper, router } = await review(vi.fn().mockRejectedValue(new Error('down')));
    await wrapper.get('[data-testid="pay"]').trigger('click');
    await flushPromises();
    expect(wrapper.get('[role="alert"]').text()).toContain('No pudimos completar el pago');
    expect(router.currentRoute.value.name).toBe('collection');
  });

  it('disables paying and offers to retry the quote when it is not fresh', async () => {
    const { wrapper, store } = await review();
    store.commit('checkout/CLEAR_QUOTE');
    store.commit('checkout/SET_QUOTE_ERROR', 'No pudimos calcular el total. Intenta de nuevo.');
    await flushPromises();
    expect(wrapper.get('[data-testid="pay"]').attributes('disabled')).toBeDefined();
    expect(wrapper.get('[role="alert"]').text()).toContain('No pudimos calcular el total');
    await wrapper.get('[data-testid="requote"]').trigger('click');
    await flushPromises();
    expect(store.getters['checkout/quoteFresh']).toBe(true);
    expect(wrapper.get('[data-testid="pay"]').attributes('disabled')).toBeUndefined();
  });

  it('stays busy as Procesando while paying and until the order is shown', async () => {
    let release: (view: ReturnType<typeof aTransactionView>) => void = () => undefined;
    const createTransaction = vi.fn().mockReturnValue(
      new Promise((resolve) => {
        release = resolve;
      }),
    );
    const { wrapper, router } = await review(createTransaction);
    await wrapper.get('[data-testid="pay"]').trigger('click');
    await flushPromises();
    const pay = wrapper.get('[data-testid="pay"]');
    expect(pay.text()).toBe('Procesando…');
    expect(pay.attributes('disabled')).toBeDefined();
    release(aTransactionView({ id: 't7' }));
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('order'));
    expect(wrapper.get('[data-testid="pay"]').text()).toBe('Procesando…');
    expect(createTransaction).toHaveBeenCalledTimes(1);
  });

  it('builds the total and the pay label from the fresh quote only', async () => {
    const { wrapper, store } = await review();
    store.commit('checkout/PATCH_DELIVERY', { cityCode: 'MDE' });
    await flushPromises();
    expect(store.getters['checkout/quoteFresh']).toBe(false);
    expect(wrapper.text()).not.toContain('$105.000');
    expect(wrapper.get('[data-testid="pay"]').text()).toBe('Pagar');
  });

  it('never reads «Pagar » without an amount: busy while it quotes again, bare when stale', async () => {
    const { wrapper, store } = await review();
    const pay = () => wrapper.get('[data-testid="pay"]');
    expect(pay().element.textContent).toBe('Pagar $105.000');
    store.commit('checkout/PATCH_DELIVERY', { cityCode: 'MDE' });
    store.commit('checkout/SET_QUOTING', true);
    await flushPromises();
    expect(pay().text()).toBe('Procesando…');
    expect(pay().attributes('aria-busy')).toBe('true');
    expect(pay().attributes('disabled')).toBeDefined();
    store.commit('checkout/SET_QUOTING', false);
    await flushPromises();
    expect(pay().element.textContent).not.toMatch(/Pagar\s+$/);
    expect(pay().text()).toBe('Pagar');
  });

  it('leaves a failed terms load to the terms field', async () => {
    const { wrapper, store } = await review();
    store.commit('payment/SET_ERROR', 'No pudimos cargar los términos');
    await flushPromises();
    expect(wrapper.find('[role="alert"]').exists()).toBe(false);
  });
});
