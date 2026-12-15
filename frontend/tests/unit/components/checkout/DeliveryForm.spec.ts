import { fakeApi } from '@tests/support/factories/api.fake';
import { aStore } from '@tests/support/factories/store.factory';
import { renderWithStore } from '@tests/support/render';
import { flushPromises, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import DeliveryForm from '@/components/checkout/DeliveryForm.vue';
import { NetworkError } from '@/services/api/network.error';

const mounted: { unmount: () => void }[] = [];

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
});

function optionTexts(): string[] {
  return [...document.body.querySelectorAll('[role="option"]')].map(
    (item) => item.textContent?.trim() ?? '',
  );
}

async function openCities(wrapper: VueWrapper) {
  await wrapper
    .get('[role="combobox"]')
    .trigger('pointerdown', { button: 0, ctrlKey: false, pointerType: 'mouse' });
  await flushPromises();
}

async function chooseOption(text: string) {
  const option = [...document.body.querySelectorAll('[role="option"]')].find(
    (item) => item.textContent?.trim() === text,
  ) as HTMLElement;
  option.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType: 'mouse' }));
  option.click();
  await flushPromises();
}

async function renderForm(store = aStore().store) {
  const ctx = await renderWithStore(DeliveryForm, { store });
  mounted.push(ctx.wrapper);
  return ctx;
}

describe('DeliveryForm', () => {
  it('shows the +57 prefix and validates the phone', async () => {
    const { wrapper, store } = await renderForm();
    expect(wrapper.get('[data-testid="phone-prefix"]').text()).toBe('+57');
    const phone = wrapper.get('input[autocomplete="tel-national"]');
    expect(phone.attributes('inputmode')).toBe('tel');
    expect(phone.attributes('type')).toBe('text');
    await phone.setValue('1234');
    await phone.trigger('blur');
    expect(wrapper.text()).toContain('Celular colombiano de 10 dígitos que empieza en 3');
    expect(phone.attributes('aria-invalid')).toBe('true');
    await phone.setValue('300 123 4567');
    expect(store.state.checkout.delivery.phone).toBe('300 123 4567');
    expect(wrapper.text()).not.toContain('Celular colombiano');
    expect(phone.attributes('aria-invalid')).toBeUndefined();
  });

  it('fits a pasted phone with the +57 prefix and accepts it', async () => {
    const { wrapper, store } = await renderForm();
    const phone = wrapper.get('input[autocomplete="tel-national"]');
    const pasted = '+57 300 123 4567';
    expect(Number(phone.attributes('maxlength'))).toBeGreaterThanOrEqual(pasted.length);
    await phone.setValue(pasted);
    await phone.trigger('blur');
    expect(store.state.checkout.delivery.phone).toBe(pasted);
    expect(wrapper.text()).not.toContain('Celular colombiano');
    expect(phone.attributes('aria-invalid')).toBeUndefined();
  });

  it('links the acceptance permalinks with rel noopener', async () => {
    const { wrapper, store } = await renderForm();
    await store.dispatch('payment/loadAcceptanceLinks');
    await flushPromises();
    const links = wrapper.findAll('[data-testid="terms-label"] a');
    expect(links.map((link) => link.attributes('href'))).toEqual([
      'https://example.com/acc',
      'https://example.com/per',
    ]);
    for (const link of links) {
      expect(link.attributes('target')).toBe('_blank');
      expect(link.attributes('rel')).toBe('noopener noreferrer');
    }
    expect(wrapper.get('[data-testid="terms-label"]').text()).toContain(
      'autorización de datos personales de Wompi',
    );
  });

  it('names the provider in the acceptance text', async () => {
    const { wrapper, store } = await renderForm();
    store.commit('payment/SET_PROVIDER_NAME', 'Wompi');
    await flushPromises();
    expect(wrapper.get('[data-testid="terms-label"]').text()).toContain(
      'Acepto los términos y condiciones y la autorización de datos personales de Wompi',
    );
  });

  it('falls back to a neutral name', async () => {
    const { wrapper, store } = await renderForm();
    store.commit('payment/SET_PROVIDER_NAME', null);
    await flushPromises();
    expect(wrapper.get('[data-testid="terms-label"]').text()).toContain(
      'Acepto los términos y condiciones y la autorización de datos personales de la pasarela de pago',
    );
  });

  it('renders the terms without links while they are missing and retries after a failure', async () => {
    const getAcceptanceTokens = vi
      .fn()
      .mockRejectedValueOnce(new NetworkError())
      .mockResolvedValue({
        acceptanceToken: 'a',
        acceptancePermalink: 'https://example.com/acc',
        personalAuthToken: 'p',
        personalAuthPermalink: 'https://example.com/per',
      });
    const { wrapper, store } = await renderForm(
      aStore({ api: fakeApi({ getAcceptanceTokens }) }).store,
    );
    expect(wrapper.find('[data-testid="terms-label"] a').exists()).toBe(false);
    expect(wrapper.get('[data-testid="terms-label"]').text()).toContain('términos y condiciones');
    await store.dispatch('payment/loadAcceptanceLinks');
    await flushPromises();
    expect(wrapper.text()).toContain('No pudimos cargar los términos.');
    await wrapper.get('[data-testid="terms-retry"]').trigger('click');
    await flushPromises();
    expect(wrapper.findAll('[data-testid="terms-label"] a')).toHaveLength(2);
    expect(wrapper.find('[data-testid="terms-retry"]').exists()).toBe(false);
  });

  it('renders the city as a labelled combobox with a placeholder', async () => {
    const { wrapper } = await renderForm();
    const trigger = wrapper.get('[role="combobox"]');
    expect(wrapper.get(`label[for="${trigger.attributes('id')}"]`).text()).toBe('Ciudad');
    expect(trigger.text()).toBe('Elige tu ciudad');
  });

  it('keeps a hidden native select for autofill inside a form and writes its value', async () => {
    const { wrapper, store } = await renderForm();
    await flushPromises();
    const native = wrapper.get('form select[name="cityCode"][autocomplete="address-level2"]');
    (native.element as HTMLSelectElement).value = 'BOG';
    await native.trigger('input');
    await native.trigger('change');
    expect(store.state.checkout.delivery.cityCode).toBe('BOG');
  });

  it('lists each city with its delivery fee and writes the chosen one', async () => {
    const { wrapper, store } = await renderForm();
    await openCities(wrapper);
    expect(optionTexts()).toEqual(['Bogotá · $10.000', 'Medellín · $12.000']);
    await chooseOption('Medellín · $12.000');
    expect(store.state.checkout.delivery.cityCode).toBe('MDE');
    expect(wrapper.get('[role="combobox"]').text()).toBe('Medellín · $12.000');
  });

  it('gives the hidden native options the bare city name and code', async () => {
    const { wrapper } = await renderForm();
    await flushPromises();
    const options = [...wrapper.element.querySelectorAll('select[name="cityCode"] option')].filter(
      (option) => (option as HTMLOptionElement).value !== '',
    ) as HTMLOptionElement[];
    expect(options.map((option) => option.textContent?.trim())).toEqual(['Bogotá', 'Medellín']);
    expect(options.map((option) => option.value)).toEqual(['BOG', 'MDE']);
  });

  it('names each open option starting with the city and a separator', async () => {
    const { wrapper } = await renderForm();
    await openCities(wrapper);
    for (const option of document.body.querySelectorAll('[role="option"]')) {
      expect(option.textContent?.trim()).toMatch(/^(Bogotá|Medellín) · \$/);
    }
  });

  it('names each option by its city and describes it with the fee', async () => {
    const { wrapper } = await renderForm();
    await openCities(wrapper);
    const options = [...document.body.querySelectorAll('[role="option"]')];
    const names = options.map((option) =>
      document.getElementById(option.getAttribute('aria-labelledby') ?? '')?.textContent?.trim(),
    );
    const fees = options.map((option) =>
      document.getElementById(option.getAttribute('aria-describedby') ?? '')?.textContent?.trim(),
    );
    expect(names).toEqual(['Bogotá', 'Medellín']);
    expect(fees).toEqual(['$10.000', '$12.000']);
  });

  it('shows the placeholder when empty and the city with its fee after choosing', async () => {
    const { wrapper } = await renderForm();
    expect(wrapper.get('[role="combobox"]').text()).toBe('Elige tu ciudad');
    await openCities(wrapper);
    await chooseOption('Bogotá · $10.000');
    expect(wrapper.get('[role="combobox"]').text()).toBe('Bogotá · $10.000');
  });

  it('shows the city error only after the list closes with no city chosen', async () => {
    const { wrapper } = await renderForm();
    await openCities(wrapper);
    expect(wrapper.text()).not.toContain('Elige una ciudad de la lista');
    expect(wrapper.get('[role="combobox"]').attributes('aria-invalid')).toBeUndefined();
    document.body
      .querySelector('[role="listbox"]')
      ?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await flushPromises();
    expect(document.body.querySelector('[role="listbox"]')).toBeNull();
    expect(wrapper.text()).toContain('Elige una ciudad de la lista');
    expect(wrapper.get('[role="combobox"]').attributes('aria-invalid')).toBe('true');
  });

  it('labels every field, writes the other fields and toggles the terms', async () => {
    const { wrapper, store } = await renderForm();
    const name = wrapper.get('input[autocomplete="name"]');
    await name.setValue('Ana Pérez');
    await wrapper.get('input[type="email"]').setValue('ana@example.com');
    await wrapper.get('input[autocomplete="address-line1"]').setValue('Calle 1 # 2-3');
    await wrapper.get('input[autocomplete="address-line2"]').setValue('Apto 5');
    expect(store.state.checkout.delivery).toMatchObject({
      fullName: 'Ana Pérez',
      email: 'ana@example.com',
      addressLine: 'Calle 1 # 2-3',
      addressDetail: 'Apto 5',
    });
    for (const input of wrapper.findAll('input:not([role="checkbox"]), button[role="combobox"]')) {
      expect(wrapper.find(`label[for="${input.attributes('id')}"]`).exists()).toBe(true);
    }
    await wrapper.get('[data-testid="terms-checkbox"]').trigger('click');
    expect(store.state.checkout.delivery.acceptedTerms).toBe(true);
    await name.trigger('blur');
    expect(store.state.checkout.deliveryTouched.fullName).toBe(true);
  });

  it('shows server errors under the field', async () => {
    const { wrapper, store } = await renderForm();
    store.commit('checkout/SET_SERVER_ERRORS', { email: 'Ese correo no es válido' });
    await flushPromises();
    expect(wrapper.text()).toContain('Ese correo no es válido');
  });
});
