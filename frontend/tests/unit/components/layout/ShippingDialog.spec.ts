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
    const { store, wrapper } = await renderWithStore(ShippingDialog, {
      store: aStore({ api: fakeApi({ getDeliveryOptions }) }).store,
    });
    await store.dispatch('ui/openShipping');
    await flushPromises();
    expect(document.body.textContent).toContain('No pudimos cargar las tarifas');
    expect(document.body.textContent).not.toContain('Cargando tarifas');
    document.querySelector<HTMLButtonElement>('[data-testid="shipping-retry"]')?.click();
    await flushPromises();
    expect(getDeliveryOptions).toHaveBeenCalledTimes(2);
    expect(document.body.textContent).toContain('Tarifa base $5.000');
    expect(document.body.textContent).toContain('Medellín');
    expect(document.body.textContent).not.toContain('No pudimos cargar las tarifas');
    wrapper.unmount();
  });

  it('shows four skeleton rows while loading and removes them once loaded', async () => {
    let release: (value: ReturnType<typeof deliveryOptions>) => void = () => {};
    const getDeliveryOptions = vi.fn().mockReturnValue(
      new Promise((resolve) => {
        release = resolve;
      }),
    );
    const { store, wrapper } = await renderWithStore(ShippingDialog, {
      store: aStore({ api: fakeApi({ getDeliveryOptions }) }).store,
    });
    await store.dispatch('ui/openShipping');
    await flushPromises();
    const status = document.body.querySelector('[role="status"][aria-busy="true"]');
    expect(status?.textContent).toContain('Cargando tarifas…');
    expect(status?.querySelector('.sr-only')?.textContent).toBe('Cargando tarifas…');
    expect(status?.querySelectorAll('[data-testid="rate-row"]')).toHaveLength(10);
    release(deliveryOptions());
    await flushPromises();
    expect(document.body.querySelector('[role="status"]')).toBeNull();
    expect(document.body.textContent).not.toContain('Cargando tarifas');
    wrapper.unmount();
  });

  it('caps the dialog height with dynamic viewport units', async () => {
    const { store, wrapper } = await renderWithStore(ShippingDialog);
    await store.dispatch('ui/openShipping');
    await flushPromises();
    const dialog = [...document.body.querySelectorAll('[role="dialog"]')].at(-1);
    expect(dialog?.className).toContain('max-h-[90dvh]');
    expect(dialog?.className).not.toContain('max-h-[90vh]');
    wrapper.unmount();
  });

  it('closes with Escape', async () => {
    const { store, wrapper } = await renderWithStore(ShippingDialog);
    await store.dispatch('ui/openShipping');
    await flushPromises();
    expect(store.state.ui.shippingOpen).toBe(true);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await flushPromises();
    expect(store.state.ui.shippingOpen).toBe(false);
    expect(document.body.querySelector('[role="dialog"]')).toBeNull();
    wrapper.unmount();
  });

  it('closes and reopens', async () => {
    const { store, wrapper } = await renderWithStore(ShippingDialog);
    await store.dispatch('ui/openShipping');
    await flushPromises();
    [...document.body.querySelectorAll<HTMLButtonElement>('[data-slot="dialog-close"]')]
      .at(-1)
      ?.click();
    await flushPromises();
    expect(store.state.ui.shippingOpen).toBe(false);
    expect(document.body.querySelector('[role="dialog"]')).toBeNull();
    await store.dispatch('ui/openShipping');
    await flushPromises();
    expect(document.body.querySelector('[role="dialog"]')).not.toBeNull();
    wrapper.unmount();
  });
});
