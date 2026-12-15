import { fakeApi } from '@tests/support/factories/api.fake';
import { anApiError } from '@tests/support/factories/api-error.factory';
import { aProduct } from '@tests/support/factories/product.factory';
import { aStore } from '@tests/support/factories/store.factory';
import { fakeTokenizer } from '@tests/support/factories/tokenizer.fake';
import { renderWithStore } from '@tests/support/render';
import { flushPromises } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import PaymentDetailsDialog from '@/components/checkout/PaymentDetailsDialog.vue';
import { TokenizationRejectedError } from '@/services/payments/tokenization-rejected.error';

const mounted: { unmount: () => void }[] = [];

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
});

const card = {
  number: '4242 4242 4242 4242',
  holder: 'Laura Gómez',
  expiry: '12/29',
  cvc: '123',
  installments: 1,
};

const delivery = {
  fullName: 'Laura Gómez',
  email: 'laura@example.com',
  phone: '3001234567',
  cityCode: 'BOG',
  addressLine: 'Calle 1 # 2-3',
  addressDetail: '',
  acceptedTerms: true,
};

function button(text: string): HTMLButtonElement | undefined {
  return [...document.body.querySelectorAll('button')].find(
    (item) => item.textContent?.trim() === text,
  );
}

async function openDialog(options: Parameters<typeof aStore>[0] = {}, withData = true) {
  const { store, deps } = aStore(options);
  const product = aProduct();
  store.commit('catalog/UPSERT_PRODUCT', product);
  await store.dispatch('checkout/selectProduct', product);
  await store.dispatch('catalog/fetchDeliveryOptions');
  if (withData) {
    await store.dispatch('checkout/card/update', card);
    await store.dispatch('checkout/updateDelivery', delivery);
  }
  await store.dispatch('checkout/startDetails');
  const { wrapper } = await renderWithStore(PaymentDetailsDialog, { store });
  mounted.push(wrapper);
  await flushPromises();
  return { store, deps, wrapper };
}

describe('PaymentDetailsDialog', () => {
  it('tokenizes and moves to the summary when both tabs are valid', async () => {
    const { store, deps } = await openDialog();
    expect(document.body.textContent).toContain('Pago y entrega');
    button('Continuar a entrega')?.click();
    await flushPromises();
    expect(store.state.ui.detailsTab).toBe('delivery');
    button('Ver resumen')?.click();
    await flushPromises();
    expect(deps.tokenizer.tokenize).toHaveBeenCalledTimes(1);
    expect(store.state.payment.cardToken).toBe('tok_1');
    expect(store.state.checkout.step).toBe('summary');
    expect(store.state.checkout.quote).not.toBeNull();
  });

  it('closes the dialog when the summary opens without going back to the product', async () => {
    const { store } = await openDialog();
    button('Continuar a entrega')?.click();
    await flushPromises();
    button('Ver resumen')?.click();
    await flushPromises();
    expect(store.state.ui.detailsOpen).toBe(false);
    expect(store.state.checkout.step).toBe('summary');
  });

  it('shows the gateway error and stays on the card tab', async () => {
    const tokenizer = fakeTokenizer({
      tokenize: vi.fn().mockRejectedValue(new TokenizationRejectedError(422)),
    });
    const { store } = await openDialog({ tokenizer });
    button('Continuar a entrega')?.click();
    await flushPromises();
    button('Ver resumen')?.click();
    await flushPromises();
    expect(store.state.ui.detailsTab).toBe('card');
    expect(store.state.checkout.step).toBe('details');
    expect(document.body.textContent).toContain(
      'La pasarela de pago no aceptó la tarjeta. Revisa los datos.',
    );
    expect(button('Continuar a entrega')).toBeDefined();
  });

  it('goes back to the card tab when Ver resumen is pressed with an invalid card', async () => {
    const { store } = await openDialog({}, false);
    await store.dispatch('checkout/updateDelivery', delivery);
    await store.dispatch('ui/setDetailsTab', 'delivery');
    await flushPromises();
    button('Ver resumen')?.click();
    await flushPromises();
    expect(store.state.ui.detailsTab).toBe('card');
    expect(store.state.checkout.step).toBe('details');
  });

  it('skips the tokenizer and continues when a token exists and the form is empty', async () => {
    const { store, deps } = await openDialog({}, false);
    store.commit('payment/SET_CARD_TOKEN', 'tok_1');
    store.commit('checkout/SET_CARD_META', { brand: 'VISA', last4: '4242', installments: 1 });
    await flushPromises();
    expect(document.body.textContent).toContain('1 Tarjeta ✓');
    button('Continuar a entrega')?.click();
    await flushPromises();
    expect(store.state.ui.detailsTab).toBe('delivery');
    await store.dispatch('checkout/updateDelivery', delivery);
    button('Ver resumen')?.click();
    await flushPromises();
    expect(deps.tokenizer.tokenize).not.toHaveBeenCalled();
    expect(store.state.checkout.step).toBe('summary');
  });

  it('keeps the terms links after Usar otra tarjeta', async () => {
    const { store, deps } = await openDialog({}, false);
    store.commit('payment/SET_CARD_TOKEN', 'tok_1');
    store.commit('checkout/SET_CARD_META', { brand: 'VISA', last4: '4242', installments: 1 });
    await flushPromises();
    const terms = () => document.body.querySelectorAll('[data-testid="terms-label"] a').length;
    document.body.querySelector<HTMLElement>('[data-testid="use-another-card"]')?.click();
    await flushPromises();
    expect(store.state.payment.cardToken).toBeNull();
    expect(store.state.payment.acceptance?.acceptancePermalink).toBe('https://example.com/acc');
    await store.dispatch('ui/setDetailsTab', 'delivery');
    await flushPromises();
    expect(terms()).toBe(2);
    expect(deps.api.getAcceptanceTokens).toHaveBeenCalledTimes(1);
  });

  it('stays on the card tab with errors when continuing with an invalid card', async () => {
    const { store } = await openDialog({}, false);
    await store.dispatch('checkout/card/update', { number: '4242' });
    await flushPromises();
    button('Continuar a entrega')?.click();
    await flushPromises();
    expect(store.state.ui.detailsTab).toBe('card');
    expect(document.body.textContent).toContain('Número de tarjeta inválido');
  });

  it('switches tabs from the tab triggers', async () => {
    const { store } = await openDialog();
    const triggers = [...document.body.querySelectorAll<HTMLElement>('[role="tab"]')];
    expect(triggers.map((item) => item.textContent?.trim())).toEqual(['1 Tarjeta', '2 Entrega']);
    triggers[1].dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }));
    await flushPromises();
    expect(store.state.ui.detailsTab).toBe('delivery');
    expect(button('Ver resumen')).toBeDefined();
  });

  it('disables the button and says Validando tarjeta… while tokenizing', async () => {
    const { store } = await openDialog();
    await store.dispatch('ui/setDetailsTab', 'delivery');
    store.commit('payment/SET_BUSY', 'tokenizing');
    await flushPromises();
    const busy = button('Validando tarjeta…');
    expect(busy?.disabled).toBe(true);
    expect(busy?.getAttribute('aria-busy')).toBe('true');
    expect(button('Ver resumen')).toBeUndefined();
  });

  it('shows the quote error near the button and stays in the dialog', async () => {
    const api = fakeApi({
      quote: vi.fn().mockRejectedValue(anApiError(500, 'X', {}, 'Sin conexión con el cálculo')),
    });
    const { store } = await openDialog({ api });
    await store.dispatch('ui/setDetailsTab', 'delivery');
    await flushPromises();
    button('Ver resumen')?.click();
    await flushPromises();
    expect(store.state.checkout.step).toBe('details');
    expect(document.body.querySelector('[data-testid="quote-error"]')?.textContent).toContain(
      'No pudimos calcular el total. Intenta de nuevo.',
    );
  });

  it('loads the acceptance links on opening only when missing', async () => {
    const first = await openDialog();
    expect(first.deps.api.getAcceptanceTokens).toHaveBeenCalledTimes(1);
    expect(first.store.state.payment.acceptance?.acceptancePermalink).toBe(
      'https://example.com/acc',
    );
    for (const wrapper of mounted.splice(0)) wrapper.unmount();
    const { store, deps } = aStore();
    store.commit('payment/SET_ACCEPTANCE', {
      acceptanceToken: 'a',
      acceptancePermalink: 'https://example.com/acc',
      personalAuthToken: 'p',
      personalAuthPermalink: 'https://example.com/per',
    });
    await store.dispatch('checkout/startDetails');
    const { wrapper } = await renderWithStore(PaymentDetailsDialog, { store });
    mounted.push(wrapper);
    expect(deps.api.getAcceptanceTokens).not.toHaveBeenCalled();
  });

  it('does not move to the summary when the dialog was closed while tokenizing', async () => {
    let resolve: (value: { token: string; brand: string; lastFour: string }) => void = () => {};
    const tokenizeCard = vi.fn().mockReturnValue(
      new Promise((done) => {
        resolve = done;
      }),
    );
    const { store } = await openDialog({ tokenizer: fakeTokenizer({ tokenize: tokenizeCard }) });
    await store.dispatch('ui/setDetailsTab', 'delivery');
    await flushPromises();
    button('Ver resumen')?.click();
    await flushPromises();
    button('Cerrar')?.click();
    await flushPromises();
    resolve({ token: 'tok_1', brand: 'VISA', lastFour: '4242' });
    await flushPromises();
    expect(store.state.checkout.step).toBe('product');
    expect(store.state.ui.detailsOpen).toBe(false);
  });

  it('closing with the X button goes back to the product', async () => {
    const { store } = await openDialog();
    button('Cerrar')?.click();
    await flushPromises();
    expect(store.state.ui.detailsOpen).toBe(false);
    expect(store.state.checkout.step).toBe('product');
  });

  it('closing with Escape goes back to the product', async () => {
    const { store } = await openDialog();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await flushPromises();
    expect(store.state.ui.detailsOpen).toBe(false);
    expect(store.state.checkout.step).toBe('product');
  });

  it('caps the sheet height with dynamic viewport units', async () => {
    await openDialog();
    const dialog = document.body.querySelector('[role="dialog"]');
    expect(dialog?.className).toContain('max-h-[90dvh]');
    expect(dialog?.className).not.toContain('max-h-[90vh]');
  });

  it('renders nothing when the dialog is closed', async () => {
    const { store } = aStore();
    const { wrapper } = await renderWithStore(PaymentDetailsDialog, { store });
    mounted.push(wrapper);
    expect(document.body.textContent).not.toContain('Pago y entrega');
  });
});
