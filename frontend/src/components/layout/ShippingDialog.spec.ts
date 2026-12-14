import { flushPromises } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { aStore, deliveryOptions, fakeApi } from '@/test/factories';
import { renderWithStore } from '@/test/render';
import ShippingDialog from './ShippingDialog.vue';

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
});
