import { renderWithStore } from '@tests/support/render';
import { flushPromises } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import CardForm from '@/components/checkout/CardForm.vue';

const mounted: { unmount: () => void }[] = [];

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
});

async function renderForm() {
  const ctx = await renderWithStore(CardForm);
  mounted.push(ctx.wrapper);
  return ctx;
}

describe('CardForm', () => {
  it('detects VISA and dims Mastercard while typing 4242', async () => {
    const { wrapper } = await renderForm();
    expect(wrapper.get('[data-testid="badge-visa"]').attributes('data-dimmed')).toBe('false');
    expect(wrapper.get('[data-testid="badge-mastercard"]').attributes('data-dimmed')).toBe('false');
    await wrapper.get('input[autocomplete="cc-number"]').setValue('4242');
    expect(wrapper.get('[data-testid="badge-visa"]').attributes('data-dimmed')).toBe('false');
    expect(wrapper.get('[data-testid="badge-mastercard"]').attributes('data-dimmed')).toBe('true');
    expect(wrapper.get('[data-testid="brand-label"]').text()).toBe('VISA');
  });

  it('tells which cards are accepted from the start', async () => {
    const { wrapper } = await renderForm();
    const number = wrapper.get('input[autocomplete="cc-number"]');
    const hintId = (number.attributes('aria-describedby') ?? '').split(' ')[0] ?? '';
    expect(wrapper.get(`#${hintId}`).text()).toBe(
      'Aceptamos Visa, Mastercard y American Express. No se aceptan tarjetas virtuales.',
    );
    await number.setValue('6011');
    await number.trigger('blur');
    const ids = (number.attributes('aria-describedby') ?? '').split(' ');
    expect(ids).toContain(hintId);
    expect(ids).toHaveLength(2);
  });

  it('shows AMEX and takes a 4-digit cvc for American Express', async () => {
    const { wrapper } = await renderForm();
    await wrapper.get('input[autocomplete="cc-number"]').setValue('3782822463100059');
    expect(wrapper.get('[data-testid="brand-label"]').text()).toBe('AMEX');
    expect((wrapper.get('input[autocomplete="cc-number"]').element as HTMLInputElement).value).toBe(
      '3782 822463 10005',
    );
    const cvc = wrapper.get('input[autocomplete="cc-csc"]');
    expect(cvc.attributes('maxlength')).toBe('4');
    await cvc.setValue('12345');
    expect((cvc.element as HTMLInputElement).value).toBe('1234');
  });

  it('trims the cvc when the brand changes', async () => {
    const { wrapper, store } = await renderForm();
    await wrapper.get('input[autocomplete="cc-number"]').setValue('378282246310005');
    await wrapper.get('input[autocomplete="cc-csc"]').setValue('1234');
    await wrapper.get('input[autocomplete="cc-number"]').setValue('4242424242424242');
    await flushPromises();
    expect(store.state.checkout.card.cvc).toBe('123');
    expect(wrapper.get('input[autocomplete="cc-csc"]').attributes('maxlength')).toBe('3');
  });

  it('shows the expiry error after blur', async () => {
    const { wrapper } = await renderForm();
    const expiry = wrapper.get('input[autocomplete="cc-exp"]');
    await expiry.setValue('0824');
    expect(wrapper.text()).not.toContain('Esta tarjeta ya venció');
    await expiry.trigger('blur');
    expect(wrapper.text()).toContain('Esta tarjeta ya venció');
    expect(expiry.attributes('aria-invalid')).toBe('true');
    const describedBy = expiry.attributes('aria-describedby') ?? '';
    expect(wrapper.get(`#${describedBy}`).text()).toBe('Esta tarjeta ya venció');
  });

  it('formats the number in groups of four', async () => {
    const { wrapper, store } = await renderForm();
    const number = wrapper.get('input[autocomplete="cc-number"]');
    await number.setValue('4242424242424242');
    expect((number.element as HTMLInputElement).value).toBe('4242 4242 4242 4242');
    expect(store.state.checkout.card.number).toBe('4242 4242 4242 4242');
    await number.setValue('42a4 2');
    expect((number.element as HTMLInputElement).value).toBe('4242');
    expect(wrapper.get('[data-testid="preview-number"]').text()).toBe('4242');
  });

  it('formats the expiry with a slash and accepts deleting it', async () => {
    const { wrapper } = await renderForm();
    const expiry = wrapper.get('input[autocomplete="cc-exp"]');
    await expiry.setValue('08');
    expect((expiry.element as HTMLInputElement).value).toBe('08/');
    await expiry.setValue('08');
    expect((expiry.element as HTMLInputElement).value).toBe('08');
    await expiry.setValue('0827');
    expect((expiry.element as HTMLInputElement).value).toBe('08/27');
  });

  it('inputs use the cc autocomplete attributes', async () => {
    const { wrapper } = await renderForm();
    const number = wrapper.get('input[autocomplete="cc-number"]');
    expect(number.attributes('inputmode')).toBe('numeric');
    expect(wrapper.find('input[autocomplete="cc-name"]').exists()).toBe(true);
    expect(wrapper.find('input[autocomplete="cc-exp"]').exists()).toBe(true);
    const cvc = wrapper.get('input[autocomplete="cc-csc"]');
    expect(cvc.attributes('type')).toBe('text');
    expect(cvc.attributes('inputmode')).toBe('numeric');
    expect(cvc.attributes('maxlength')).toBe('3');
    for (const input of wrapper.findAll('input, button[role="combobox"]')) {
      expect(wrapper.find(`label[for="${input.attributes('id')}"]`).exists()).toBe(true);
    }
  });

  it('keeps a pasted MM/YYYY expiry as MM/YY without errors', async () => {
    const { wrapper } = await renderForm();
    const expiry = wrapper.get('input[autocomplete="cc-exp"]');
    expect(expiry.attributes('maxlength')).toBeUndefined();
    await expiry.setValue('08/2030');
    await expiry.trigger('blur');
    expect((expiry.element as HTMLInputElement).value).toBe('08/30');
    expect(wrapper.text()).not.toContain('Usa el formato');
    expect(wrapper.text()).not.toContain('ya venció');
  });

  it('normalizes a pasted number with separators and uses a neutral placeholder', async () => {
    const { wrapper, store } = await renderForm();
    const number = wrapper.get('input[autocomplete="cc-number"]');
    expect(number.attributes('placeholder')).toBe('1234 5678 9012 3456');
    expect(number.attributes('maxlength')).toBeUndefined();
    await number.setValue('4242 - 4242 - 4242 - 4242');
    expect((number.element as HTMLInputElement).value).toBe('4242 4242 4242 4242');
    await number.trigger('blur');
    expect(store.getters['checkout/card/errors'].number).toBeUndefined();
  });

  it('shows the installments as a labelled combobox with 1 cuota by default', async () => {
    const { wrapper } = await renderForm();
    const trigger = wrapper.get('[role="combobox"]');
    expect(wrapper.get(`label[for="${trigger.attributes('id')}"]`).text()).toBe('Cuotas');
    expect(trigger.text()).toBe('1 cuota');
  });

  it('offers 1 to 36 installments and stores the chosen count', async () => {
    const { wrapper, store } = await renderForm();
    await wrapper
      .get('[role="combobox"]')
      .trigger('pointerdown', { button: 0, ctrlKey: false, pointerType: 'mouse' });
    await flushPromises();
    const options = [...document.body.querySelectorAll('[role="option"]')] as HTMLElement[];
    expect(options).toHaveLength(36);
    expect(options[0].textContent?.trim()).toBe('1 cuota');
    const three = options.find((item) => item.textContent?.trim() === '3 cuotas') as HTMLElement;
    three.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType: 'mouse' }));
    three.click();
    await flushPromises();
    expect(store.state.checkout.card.installments).toBe(3);
    expect(wrapper.get('[role="combobox"]').text()).toBe('3 cuotas');
  });

  it('keeps the cvc to digits', async () => {
    const { wrapper, store } = await renderForm();
    await wrapper.get('input[autocomplete="cc-csc"]').setValue('1a2b3');
    expect(store.state.checkout.card.cvc).toBe('123');
  });

  it('shows a ready card with a link to use another one when a token exists and the form is empty', async () => {
    const { wrapper, store } = await renderForm();
    store.commit('payment/SET_CARD_TOKEN', 'tok_1');
    store.commit('checkout/SET_CARD_META', { brand: 'VISA', last4: '4242', installments: 1 });
    store.commit('checkout/SET_COMPLETED', { delivery: true });
    await flushPromises();
    expect(wrapper.text()).toContain('Tarjeta VISA •••• 4242 lista');
    expect(wrapper.find('input').exists()).toBe(false);
    await wrapper.get('[data-testid="use-another-card"]').trigger('click');
    await flushPromises();
    expect(store.state.payment.cardToken).toBeNull();
    expect(store.state.checkout.step).toBe('card');
    expect(wrapper.find('input[autocomplete="cc-number"]').exists()).toBe(true);
  });

  it('shows every error once the card form is submitted empty', async () => {
    const { wrapper, store } = await renderForm();
    expect(wrapper.text()).not.toContain('Escribe el número de la tarjeta');
    await store.dispatch('checkout/card/submit');
    await flushPromises();
    const text = wrapper.text();
    expect(text).toContain('Escribe el número de la tarjeta');
    expect(text).toContain('Escribe el nombre como aparece en la tarjeta');
    expect(text).toContain('Usa el formato MM/AA');
    expect(text).toContain('El CVC tiene 3 dígitos');
  });
});
