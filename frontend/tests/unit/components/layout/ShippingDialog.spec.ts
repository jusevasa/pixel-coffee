import { fakeApi } from '@tests/support/factories/api.fake';
import { deliveryOptions } from '@tests/support/factories/delivery-options.factory';
import { aStore } from '@tests/support/factories/store.factory';
import { renderWithStore } from '@tests/support/render';
import { flushPromises } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import ShippingDialog from '@/components/layout/ShippingDialog.vue';

describe('ShippingDialog', () => {
  it('shows an error on failure and retries until the cities load', async () => {
    const getDeliveryOptions = vi
      .fn()
      .mockRejectedValueOnce(new Error('x'))
      .mockResolvedValue(deliveryOptions());
    const { store } = await renderWithStore(ShippingDialog, {
      store: aStore({ api: fakeApi({ getDeliveryOptions }) }).store,
    });
    await store.dispatch('ui/toggleShipping', true);
    await flushPromises();
    expect(document.body.textContent).toContain('No pudimos cargar las tarifas');
    expect(document.body.textContent).not.toContain('Cargando tarifas');
    document.querySelector<HTMLButtonElement>('[data-testid="shipping-retry"]')?.click();
    await flushPromises();
    expect(getDeliveryOptions).toHaveBeenCalledTimes(2);
    expect(document.body.textContent).toContain('Tarifa base $5.000');
    expect(document.body.textContent).toContain('Medellín');
    expect(document.body.textContent).not.toContain('No pudimos cargar las tarifas');
  });

  it('caps the dialog height with dynamic viewport units', async () => {
    const { store, wrapper } = await renderWithStore(ShippingDialog);
    await store.dispatch('ui/toggleShipping', true);
    await flushPromises();
    const dialog = [...document.body.querySelectorAll('[role="dialog"]')].at(-1);
    expect(dialog?.className).toContain('max-h-[90dvh]');
    expect(dialog?.className).not.toContain('max-h-[90vh]');
    wrapper.unmount();
  });
});
