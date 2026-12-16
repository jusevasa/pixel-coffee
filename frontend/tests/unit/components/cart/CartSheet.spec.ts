import { fakeApi } from '@tests/support/factories/api.fake';
import { aProduct } from '@tests/support/factories/product.factory';
import { aStore } from '@tests/support/factories/store.factory';
import { inCart } from '@tests/support/pay-flow.fixtures';
import { renderWithStore } from '@tests/support/render';
import { DOMWrapper, flushPromises, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import CartSheet from '@/components/cart/CartSheet.vue';

const toast = vi.hoisted(() => vi.fn());
vi.mock('vue-sonner', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-sonner')>()),
  toast,
}));

let mounted: VueWrapper | null = null;

async function open(store: Awaited<ReturnType<typeof inCart>>['store']) {
  const result = await renderWithStore(CartSheet, { store });
  mounted = result.wrapper;
  await store.dispatch('ui/openCart');
  await flushPromises();
  return { ...result, wrapper: new DOMWrapper(document.body) };
}

function buttonByText(wrapper: DOMWrapper<HTMLElement>, text: string) {
  return wrapper.findAll('button').find((button) => button.text() === text);
}

describe('CartSheet', () => {
  afterEach(() => {
    mounted?.unmount();
    mounted = null;
    document.body.innerHTML = '';
  });

  it('shows the lines, the subtotal and the shipping note', async () => {
    const { store } = await inCart({
      products: [
        aProduct(),
        aProduct({ id: 'p2', slug: 'brisa', name: 'Brisa', priceInCents: 5000000 }),
      ],
      items: [
        { productId: 'p1', quantity: 2 },
        { productId: 'p2', quantity: 1 },
      ],
    });
    const { wrapper } = await open(store);
    expect(wrapper.text()).toContain('Aurora');
    expect(wrapper.text()).toContain('Brisa');
    expect(wrapper.get('[data-testid="cart-subtotal"]').text()).toContain('$230.000');
    expect(wrapper.text()).toContain('El envío y la tarifa se calculan en el pago');
  });

  it('updates the store from the line stepper and Quitar', async () => {
    const { store } = await inCart({
      products: [aProduct(), aProduct({ id: 'p2', slug: 'brisa', name: 'Brisa' })],
      items: [
        { productId: 'p1', quantity: 2 },
        { productId: 'p2', quantity: 1 },
      ],
    });
    const { wrapper } = await open(store);
    await wrapper.findAll('[aria-label^="Agregar una copia de "]')[0]?.trigger('click');
    await flushPromises();
    expect(store.state.cart.items[0]).toEqual({ productId: 'p1', quantity: 3 });
    await buttonByText(wrapper, 'Quitar')?.trigger('click');
    await flushPromises();
    expect(store.state.cart.items).toEqual([{ productId: 'p2', quantity: 1 }]);
  });

  it('Continuar closes the sheet and goes to the payment page', async () => {
    const { store } = await inCart();
    const { wrapper, router } = await open(store);
    await buttonByText(wrapper, 'Continuar')?.trigger('click');
    await flushPromises();
    expect(store.state.ui.cartOpen).toBe(false);
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('pay'));
  });

  it('Continuar leads to the order in progress when there is one', async () => {
    const { store } = await inCart();
    store.commit('payment/ADOPT_TRANSACTION', 'tx-9');
    const { wrapper, router } = await open(store);
    await buttonByText(wrapper, 'Continuar')?.trigger('click');
    await flushPromises();
    await vi.waitFor(() => expect(router.currentRoute.value.fullPath).toBe('/pedidos/tx-9'));
  });

  it('closes when the route changes, as with the browser back and forward buttons', async () => {
    const { store } = await inCart();
    const { router } = await open(store);
    expect(store.state.ui.cartOpen).toBe(true);
    await router.push('/obras/aurora');
    await flushPromises();
    expect(store.state.ui.cartOpen).toBe(false);
    await store.dispatch('ui/openCart');
    router.back();
    await vi.waitFor(() => expect(router.currentRoute.value.fullPath).toBe('/'));
    await flushPromises();
    expect(store.state.ui.cartOpen).toBe(false);
  });

  it('names its close button in Spanish', async () => {
    const { store } = await inCart();
    const { wrapper } = await open(store);
    const close = wrapper.find('[data-slot="sheet-content"] button.absolute');
    expect(close.find('.sr-only').text()).toBe('Cerrar');
    expect(wrapper.text()).not.toContain('Close');
  });

  it('Seguir comprando closes the sheet', async () => {
    const { store } = await inCart();
    const { wrapper } = await open(store);
    await buttonByText(wrapper, 'Seguir comprando')?.trigger('click');
    await flushPromises();
    expect(store.state.ui.cartOpen).toBe(false);
  });

  it('shows the pixel cup, the empty message and the collection link when empty', async () => {
    const { store } = aStore();
    const { wrapper, router } = await open(store);
    expect(wrapper.text()).toContain('Tu carrito está vacío');
    expect(wrapper.find('[data-testid="pixel-cup"]').exists()).toBe(true);
    expect(buttonByText(wrapper, 'Continuar')).toBeUndefined();
    await router.push('/pago');
    await buttonByText(wrapper, 'Ver colección')?.trigger('click');
    await flushPromises();
    expect(store.state.ui.cartOpen).toBe(false);
    await vi.waitFor(() => expect(router.currentRoute.value.name).toBe('collection'));
  });

  it('Vaciar carrito empties it at once and the toast can undo it', async () => {
    toast.mockClear();
    const { store } = await inCart({
      products: [aProduct(), aProduct({ id: 'p2', slug: 'brisa', name: 'Brisa' })],
      items: [
        { productId: 'p1', quantity: 2 },
        { productId: 'p2', quantity: 1 },
      ],
    });
    const { wrapper } = await open(store);
    await buttonByText(wrapper, 'Vaciar carrito')?.trigger('click');
    await flushPromises();
    expect(store.state.cart.items).toEqual([]);
    expect(wrapper.text()).toContain('Tu carrito está vacío');
    expect(toast).toHaveBeenCalledWith('Vaciaste el carrito', {
      action: { label: 'Deshacer', onClick: expect.any(Function) },
    });
    await toast.mock.calls[0]?.[1].action.onClick();
    await flushPromises();
    expect(store.state.cart.items).toEqual([
      { productId: 'p1', quantity: 2 },
      { productId: 'p2', quantity: 1 },
    ]);
  });

  it('empties the cart in English and offers to undo it', async () => {
    toast.mockClear();
    const { store } = await inCart({ deps: { languages: ['en-US'] } });
    const { wrapper } = await open(store);
    await buttonByText(wrapper, 'Clear cart')?.trigger('click');
    await flushPromises();
    expect(store.state.cart.items).toEqual([]);
    expect(toast).toHaveBeenCalledWith('You cleared your cart', {
      action: { label: 'Undo', onClick: expect.any(Function) },
    });
  });

  it('hides Vaciar carrito while a payment is in flight', async () => {
    const { store } = await inCart();
    store.commit('payment/SET_PAY_ATTEMPTED', true);
    const { wrapper } = await open(store);
    expect(buttonByText(wrapper, 'Vaciar carrito')).toBeUndefined();
  });

  it('freezes the steppers and Quitar while a payment is in flight but keeps Continuar', async () => {
    const { store } = await inCart();
    store.commit('payment/SET_PAY_ATTEMPTED', true);
    const { wrapper } = await open(store);
    expect(
      wrapper.get('[aria-label^="Agregar una copia de "]').attributes('disabled'),
    ).toBeDefined();
    expect(
      wrapper.get('[aria-label^="Quitar una copia de "]').attributes('disabled'),
    ).toBeDefined();
    expect(buttonByText(wrapper, 'Quitar')?.attributes('disabled')).toBeDefined();
    expect(buttonByText(wrapper, 'Continuar')?.attributes('disabled')).toBeUndefined();
  });

  it('fetches the catalog when opened before it has loaded', async () => {
    const listProducts = vi.fn().mockResolvedValue([aProduct()]);
    const { store } = aStore({ api: fakeApi({ listProducts }) });
    await open(store);
    expect(listProducts).toHaveBeenCalledTimes(1);
  });

  it('does not refetch an already listed catalog', async () => {
    const listProducts = vi.fn().mockResolvedValue([aProduct()]);
    const { store } = aStore({ api: fakeApi({ listProducts }) });
    store.commit('catalog/SET_PRODUCTS', [aProduct()]);
    await open(store);
    expect(listProducts).not.toHaveBeenCalled();
  });
});
