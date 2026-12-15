import { fakeApi } from '@tests/support/factories/api.fake';
import { aProduct } from '@tests/support/factories/product.factory';
import { aStore } from '@tests/support/factories/store.factory';
import { renderWithStore } from '@tests/support/render';
import { flushPromises, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import DeliveryForm from '@/components/checkout/DeliveryForm.vue';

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

  it('labels every field and writes each one', async () => {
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
    for (const input of wrapper.findAll('input, button[role="combobox"]')) {
      expect(wrapper.find(`label[for="${input.attributes('id')}"]`).exists()).toBe(true);
    }
    await name.trigger('blur');
    expect(store.state.checkout.deliveryTouched.fullName).toBe(true);
  });

  it('asks to continue when the form is submitted, as Enter in a field does', async () => {
    const { wrapper } = await renderForm();
    await wrapper.get('form').trigger('submit');
    expect(wrapper.emitted('submit')).toEqual([[]]);
  });

  it('leaves the terms to the card step', async () => {
    const { wrapper } = await renderForm();
    expect(wrapper.find('[role="checkbox"]').exists()).toBe(false);
    expect(wrapper.text()).not.toContain('términos');
  });

  it('choosing a city quotes the cart for that city', async () => {
    const { store, deps } = aStore();
    store.commit('catalog/SET_PRODUCTS', [aProduct()]);
    await store.dispatch('cart/add', { productId: 'p1', quantity: 2 });
    const { wrapper } = await renderForm(store);
    await openCities(wrapper);
    await chooseOption('Medellín · $12.000');
    expect(deps.api.quote).toHaveBeenCalledWith({
      items: [{ productId: 'p1', quantity: 2 }],
      cityCode: 'MDE',
    });
    expect(store.getters['checkout/quoteFresh']).toBe(true);
  });

  it('shows server errors under the field', async () => {
    const { wrapper, store } = await renderForm();
    store.commit('checkout/SET_SERVER_ERRORS', { email: 'Ese correo no es válido' });
    await flushPromises();
    expect(wrapper.text()).toContain('Ese correo no es válido');
  });

  it('says the rates could not load and retries under the city field', async () => {
    const getDeliveryOptions = vi
      .fn()
      .mockRejectedValueOnce(new Error('down'))
      .mockImplementation(() => fakeApi().getDeliveryOptions());
    const { store } = aStore({ api: fakeApi({ getDeliveryOptions }) });
    const { wrapper } = await renderForm(store);
    const failure = wrapper.get('[data-testid="cities-failed"]');
    expect(failure.text()).toContain('No pudimos cargar las tarifas');
    const retry = wrapper.get('[data-testid="cities-retry"]');
    expect(retry.text()).toBe('Reintentar');
    await retry.trigger('click');
    await flushPromises();
    expect(wrapper.find('[data-testid="cities-failed"]').exists()).toBe(false);
    expect(store.getters['catalog/cities']).toHaveLength(2);
  });

  it('gives the city options the check colour class', async () => {
    const { wrapper } = await renderForm();
    await openCities(wrapper);
    const option = document.body.querySelector('[role="option"]');
    expect(option?.className).toContain("[&_svg:not([class*='text-'])]:text-muted-foreground");
  });
});
