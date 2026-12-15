import { fakeApi } from '@tests/support/factories/api.fake';
import { anApiError } from '@tests/support/factories/api-error.factory';
import { aProduct } from '@tests/support/factories/product.factory';
import { aQuote, aQuoteItem } from '@tests/support/factories/quote.factory';
import { aStore } from '@tests/support/factories/store.factory';
import { aTransactionView } from '@tests/support/factories/transaction-view.factory';
import { renderWithStore } from '@tests/support/render';
import { flushPromises } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import SummarySheet from '@/components/checkout/SummarySheet.vue';
import type { Quote } from '@/services/types/quote';
import type { CardMeta } from '@/store/types/checkout-state';

const delivery = {
  fullName: 'Laura Gómez',
  email: 'laura@example.com',
  phone: '3001234567',
  cityCode: 'BOG',
  addressLine: 'Cra. 7 # 72-41',
  addressDetail: 'Apto 502',
  acceptedTerms: true,
};

const backendQuote = (): Quote =>
  aQuote({
    subtotalInCents: 9000000,
    baseFeeInCents: 300000,
    deliveryFeeInCents: 800000,
    totalInCents: 10100000,
  });

async function summaryStore(
  options: {
    quote?: Quote;
    meta?: CardMeta;
    addressDetail?: string;
    api?: ReturnType<typeof fakeApi>;
  } = {},
) {
  const { store, deps } = aStore({ api: options.api ?? fakeApi() });
  const product = aProduct();
  store.commit('catalog/UPSERT_PRODUCT', product);
  await store.dispatch('checkout/selectProduct', product);
  await store.dispatch('checkout/updateDelivery', {
    ...delivery,
    addressDetail: options.addressDetail ?? delivery.addressDetail,
  });
  store.commit('payment/SET_CARD_TOKEN', 'tok_1');
  store.commit(
    'checkout/SET_CARD_META',
    options.meta ?? { brand: 'VISA', last4: '4242', installments: 1 },
  );
  store.commit('checkout/SET_QUOTE', options.quote ?? backendQuote());
  store.commit('checkout/SET_STEP', 'summary');
  await store.dispatch('payment/ensureIdempotencyKey');
  return { store, deps };
}

describe('SummarySheet', () => {
  it('shows backend amounts and the masked card', async () => {
    const { store } = await summaryStore();
    const { wrapper } = await renderWithStore(SummarySheet, { store });
    const text = wrapper.text();
    expect(text).toContain('Paso 3 de 4');
    expect(text).toContain('Revisa antes de pagar. Aún no se ha cobrado nada.');
    expect(text).toContain('Aurora × 1');
    expect(text).toContain('$90.000');
    expect(text).toContain('Tarifa base');
    expect(text).toContain('$3.000');
    expect(text).toContain('Envío · Bogotá');
    expect(text).toContain('$8.000');
    expect(wrapper.get('[data-testid="total"]').text()).toBe('$101.000');
    expect(text).toContain('VISA •••• 4242 · 1 cuota');
    expect(text).not.toContain('1 cuotas');
    expect(text).toContain('Cra. 7 # 72-41, Apto 502, Bogotá');
    expect(text).toContain('laura@example.com');
    expect(wrapper.get('[data-testid="summary-pay"]').text()).toBe('Pagar $101.000');
    expect(text).not.toContain('Wompi');
    expect(text).not.toContain('sandbox');
  });

  it('shows one line per quoted item matched by product id', async () => {
    const quote = aQuote({
      items: [
        aQuoteItem({
          productId: 'p2',
          quantity: 2,
          unitPriceInCents: 8500000,
          subtotalInCents: 17000000,
        }),
        aQuoteItem({ productId: 'p1', quantity: 1 }),
      ],
      subtotalInCents: 26000000,
      totalInCents: 27100000,
    });
    const { store } = await summaryStore({ quote });
    store.commit('catalog/UPSERT_PRODUCT', aProduct({ id: 'p2', slug: 'bruma', name: 'Bruma' }));
    const { wrapper } = await renderWithStore(SummarySheet, { store });
    const lines = wrapper.findAll('[data-testid="summary-item"]');
    expect(lines).toHaveLength(2);
    expect(lines[0]?.text()).toContain('Bruma × 2');
    expect(lines[0]?.text()).toContain('$85.000 c/u');
    expect(lines[0]?.text()).toContain('$170.000');
    expect(lines[1]?.text()).toContain('Aurora × 1');
  });

  it('shows the quote total even when it does not match the sum of its parts', async () => {
    const quote = aQuote({
      subtotalInCents: 9000000,
      baseFeeInCents: 300000,
      deliveryFeeInCents: 800000,
      totalInCents: 12345000,
    });
    const { store } = await summaryStore({ quote });
    const { wrapper } = await renderWithStore(SummarySheet, { store });
    expect(wrapper.get('[data-testid="total"]').text()).toBe('$123.450');
    expect(wrapper.get('[data-testid="summary-pay"]').text()).toBe('Pagar $123.450');
  });

  it('uses the plural for several installments and omits an empty address detail', async () => {
    const { store } = await summaryStore({
      meta: { brand: 'MASTERCARD', last4: '4444', installments: 3 },
      addressDetail: '',
    });
    const { wrapper } = await renderWithStore(SummarySheet, { store });
    expect(wrapper.text()).toContain('MASTERCARD •••• 4444 · 3 cuotas');
    expect(wrapper.text()).toContain('Cra. 7 # 72-41, Bogotá');
    expect(wrapper.text()).not.toContain('Cra. 7 # 72-41,  ');
    expect(wrapper.text()).not.toContain('Cra. 7 # 72-41, , Bogotá');
  });

  it('pays and navigates to the order', async () => {
    const api = fakeApi({ createTransaction: vi.fn().mockResolvedValue(aTransactionView()) });
    const { store } = await summaryStore({ api });
    const { wrapper, router } = await renderWithStore(SummarySheet, { store });
    await wrapper.get('[data-testid="summary-pay"]').trigger('click');
    await flushPromises();
    expect(api.createTransaction).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => expect(router.currentRoute.value.fullPath).toBe('/pedidos/t1'));
  });

  it('shows Procesando and disables the button while paying', async () => {
    let release: (value: ReturnType<typeof aTransactionView>) => void = () => undefined;
    const api = fakeApi({
      createTransaction: vi.fn().mockReturnValue(
        new Promise((resolve) => {
          release = resolve;
        }),
      ),
    });
    const { store } = await summaryStore({ api });
    const { wrapper } = await renderWithStore(SummarySheet, { store });
    await wrapper.get('[data-testid="summary-pay"]').trigger('click');
    await flushPromises();
    const button = wrapper.get('[data-testid="summary-pay"]');
    expect(button.text()).toBe('Procesando…');
    expect(button.attributes('disabled')).toBeDefined();
    expect(button.attributes('aria-busy')).toBe('true');
    release(aTransactionView());
    await flushPromises();
  });

  it('never dispatches pay while the payment is already busy', async () => {
    const { store } = await summaryStore();
    const { wrapper } = await renderWithStore(SummarySheet, { store });
    store.commit('payment/SET_BUSY', 'paying');
    await flushPromises();
    const spy = vi.spyOn(store, 'dispatch');
    const button = wrapper.get('[data-testid="summary-pay"]');
    expect(button.attributes('disabled')).toBeDefined();
    expect(button.attributes('aria-busy')).toBe('true');
    expect(button.text()).toBe('Procesando…');
    await button.trigger('click');
    await flushPromises();
    expect(spy).not.toHaveBeenCalledWith('payment/pay');
  });

  it('disables Editar datos while paying', async () => {
    let release: (value: ReturnType<typeof aTransactionView>) => void = () => undefined;
    const api = fakeApi({
      createTransaction: vi.fn().mockReturnValue(
        new Promise((resolve) => {
          release = resolve;
        }),
      ),
    });
    const { store } = await summaryStore({ api });
    const { wrapper } = await renderWithStore(SummarySheet, { store });
    expect(wrapper.get('[data-testid="edit-details"]').attributes('disabled')).toBeUndefined();
    await wrapper.get('[data-testid="summary-pay"]').trigger('click');
    await flushPromises();
    const edit = wrapper.get('[data-testid="edit-details"]');
    expect(edit.attributes('disabled')).toBeDefined();
    await edit.trigger('click');
    await flushPromises();
    expect(store.state.checkout.step).toBe('summary');
    expect(store.state.ui.detailsOpen).toBe(false);
    release(aTransactionView());
    await flushPromises();
  });

  it('shows the payment error and stays on the summary when paying fails', async () => {
    const api = fakeApi({
      createTransaction: vi.fn().mockRejectedValue(anApiError(409, 'IDEMPOTENCY_CONFLICT')),
    });
    const { store } = await summaryStore({ api });
    const { wrapper, router } = await renderWithStore(SummarySheet, { store });
    await wrapper.get('[data-testid="summary-pay"]').trigger('click');
    await flushPromises();
    expect(wrapper.get('[data-testid="pay-error"]').text()).toBe(
      'Ya enviamos un pago con estos datos. Deja los datos como estaban para continuar.',
    );
    expect(router.currentRoute.value.fullPath).toBe('/');
    expect(wrapper.get('[data-testid="summary-pay"]').attributes('disabled')).toBeUndefined();
  });

  it('keeps the pay bar fixed on mobile', async () => {
    const { store } = await summaryStore();
    const { wrapper } = await renderWithStore(SummarySheet, { store });
    const bar = wrapper.get('[data-testid="summary-pay"]').element.parentElement;
    expect(bar?.className).toContain('fixed');
    expect(bar?.className).toContain('bottom-0');
  });

  it('edit link goes back to details', async () => {
    const { store } = await summaryStore();
    const { wrapper } = await renderWithStore(SummarySheet, { store });
    await wrapper.get('[data-testid="edit-details"]').trigger('click');
    await flushPromises();
    expect(store.state.checkout.step).toBe('details');
    expect(store.state.ui.detailsOpen).toBe(true);
    expect(wrapper.find('[data-testid="summary-pay"]').exists()).toBe(true);
  });
});
