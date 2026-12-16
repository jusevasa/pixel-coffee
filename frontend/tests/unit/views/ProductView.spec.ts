import { fakeApi } from '@tests/support/factories/api.fake';
import { anApiError } from '@tests/support/factories/api-error.factory';
import { aProduct } from '@tests/support/factories/product.factory';
import { aStore } from '@tests/support/factories/store.factory';
import { renderWithStore } from '@tests/support/render';
import { flushPromises, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { createWebHistory, type RouterHistory } from 'vue-router';
import { RequestAbortedError } from '@/services/api/request-aborted.error';
import ProductView from '@/views/ProductView.vue';

const toast = vi.hoisted(() => vi.fn());
vi.mock('vue-sonner', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-sonner')>()),
  toast,
}));

function storeWith(product = aProduct(), extra: Parameters<typeof aStore>[0] = {}) {
  const api = fakeApi({ getProduct: vi.fn().mockResolvedValue(product) });
  return aStore({ api, ...extra }).store;
}

function addButton(wrapper: VueWrapper) {
  return wrapper.get('[data-testid="add-to-cart"]');
}

describe('ProductView', () => {
  beforeEach(() => {
    toast.mockReset();
  });

  it('renders the work with price, edition, stock, the add button and the delivery line', async () => {
    const { wrapper } = await renderWithStore(ProductView, {
      route: '/obras/aurora',
      store: storeWith(),
    });
    expect(wrapper.get('h1').text()).toBe('Aurora');
    expect(wrapper.text()).toContain('Lámina impresa 30×30 cm · Edición numerada de 10');
    expect(wrapper.text()).toContain('Una obra');
    expect(wrapper.text()).toContain('$90.000');
    expect(wrapper.text()).toContain('Quedan 5 de 10');
    expect(addButton(wrapper).text()).toBe('Agregar al carrito');
    expect(wrapper.text()).not.toContain('Pagar con tarjeta de crédito');
    expect(wrapper.text()).toContain(
      'Envío a toda Colombia · Bogotá $10.000 · resto del país $12.000',
    );
    expect(wrapper.get('a[href="/"]').text()).toContain('Colección');
  });

  it('loads the hero image eagerly with high priority', async () => {
    const { wrapper } = await renderWithStore(ProductView, {
      route: '/obras/aurora',
      store: storeWith(),
    });
    const hero = wrapper.get('img');
    expect(hero.attributes('loading')).toBe('eager');
    expect(hero.attributes('fetchpriority')).toBe('high');
    expect(hero.attributes('width')).toBe('512');
    expect(hero.attributes('height')).toBe('512');
    expect(hero.classes()).toContain('pixelated');
  });

  it('changes the quantity within the stock limit', async () => {
    const { wrapper } = await renderWithStore(ProductView, {
      route: '/obras/aurora',
      store: storeWith(aProduct({ stock: 2 })),
    });
    expect(wrapper.get('[aria-live="polite"]').text()).toBe('Cantidad: 1');
    await wrapper.get('[aria-label="Agregar una copia"]').trigger('click');
    expect(wrapper.get('[aria-live="polite"]').text()).toBe('Cantidad: 2');
    expect(wrapper.get('[aria-label="Agregar una copia"]').attributes('disabled')).toBeDefined();
  });

  it('bounds the quantity by five copies per work', async () => {
    const { wrapper } = await renderWithStore(ProductView, {
      route: '/obras/aurora',
      store: storeWith(aProduct({ stock: 9 })),
    });
    for (let index = 0; index < 6; index += 1) {
      await wrapper.get('[aria-label="Agregar una copia"]').trigger('click');
    }
    expect(wrapper.get('[aria-live="polite"]').text()).toBe('Cantidad: 5');
  });

  it('shows the cap when the stock drops below the chosen quantity', async () => {
    const { wrapper, store } = await renderWithStore(ProductView, {
      route: '/obras/aurora',
      store: storeWith(),
    });
    await wrapper.get('[aria-label="Agregar una copia"]').trigger('click');
    await wrapper.get('[aria-label="Agregar una copia"]').trigger('click');
    await store.dispatch('catalog/applyStock', { productId: 'p1', stock: 1 });
    await flushPromises();
    expect(wrapper.get('[aria-live="polite"]').text()).toBe('Cantidad: 1');
    await addButton(wrapper).trigger('click');
    await flushPromises();
    expect(store.state.cart.items).toEqual([{ productId: 'p1', quantity: 1 }]);
  });

  it('grays out the image of a sold out product', async () => {
    const { wrapper } = await renderWithStore(ProductView, {
      route: '/obras/aurora',
      store: storeWith(aProduct({ stock: 0 })),
    });
    expect(wrapper.get('img').classes()).toContain('grayscale');
  });

  it('keeps the image in color when the product has stock', async () => {
    const { wrapper } = await renderWithStore(ProductView, {
      route: '/obras/aurora',
      store: storeWith(aProduct({ stock: 5 })),
    });
    expect(wrapper.get('img').classes()).not.toContain('grayscale');
  });

  it('switches the add button to Agotada when the stock drops to zero', async () => {
    const { wrapper, store } = await renderWithStore(ProductView, {
      route: '/obras/aurora',
      store: storeWith(),
    });
    expect(addButton(wrapper).text()).toBe('Agregar al carrito');
    await store.dispatch('catalog/applyStock', { productId: 'p1', stock: 0 });
    await flushPromises();
    expect(addButton(wrapper).text()).toBe('Agotada');
  });

  it('disables the add button when sold out', async () => {
    const { wrapper } = await renderWithStore(ProductView, {
      route: '/obras/aurora',
      store: storeWith(aProduct({ stock: 0 })),
    });
    expect(addButton(wrapper).text()).toBe('Agotada');
    expect(addButton(wrapper).attributes('disabled')).toBeDefined();
  });

  it('adds the chosen quantity to the cart without a notice and opens the cart', async () => {
    const { wrapper, store } = await renderWithStore(ProductView, {
      route: '/obras/aurora',
      store: storeWith(),
    });
    await wrapper.get('[aria-label="Agregar una copia"]').trigger('click');
    await addButton(wrapper).trigger('click');
    await flushPromises();
    expect(store.state.cart.items).toEqual([{ productId: 'p1', quantity: 2 }]);
    expect(toast).not.toHaveBeenCalled();
    expect(store.state.ui.cartOpen).toBe(true);
  });

  it('opens the cart even when the add is capped', async () => {
    const { wrapper, store } = await renderWithStore(ProductView, {
      route: '/obras/aurora',
      store: storeWith(aProduct({ stock: 9 })),
    });
    await store.dispatch('cart/add', { productId: 'p1', quantity: 5 });
    await addButton(wrapper).trigger('click');
    await flushPromises();
    expect(toast).toHaveBeenCalledWith('Solo puedes llevar 5 copias de esta obra');
    expect(store.state.ui.cartOpen).toBe(true);
  });

  it('disables the add button while a payment is in flight', async () => {
    const { wrapper, store } = await renderWithStore(ProductView, {
      route: '/obras/aurora',
      store: storeWith(),
    });
    expect(addButton(wrapper).attributes('disabled')).toBeUndefined();
    store.commit('payment/SET_PAY_ATTEMPTED', true);
    await flushPromises();
    expect(addButton(wrapper).attributes('disabled')).toBeDefined();
    await addButton(wrapper).trigger('click');
    expect(store.state.ui.cartOpen).toBe(false);
    expect(toast).not.toHaveBeenCalled();
  });

  it('a capped add shows how many copies fit', async () => {
    const { wrapper, store } = await renderWithStore(ProductView, {
      route: '/obras/aurora',
      store: storeWith(),
    });
    await store.dispatch('cart/add', { productId: 'p1', quantity: 4 });
    await wrapper.get('[aria-label="Agregar una copia"]').trigger('click');
    await addButton(wrapper).trigger('click');
    await flushPromises();
    expect(store.state.cart.items).toEqual([{ productId: 'p1', quantity: 5 }]);
    expect(toast).toHaveBeenCalledWith('Solo puedes llevar 5 copias de esta obra');
  });

  it('a full cart says it already holds ten works', async () => {
    const { wrapper, store } = await renderWithStore(ProductView, {
      route: '/obras/aurora',
      store: storeWith(),
    });
    store.commit(
      'cart/SET_ITEMS',
      Array.from({ length: 10 }, (_, index) => ({ productId: `x${index}`, quantity: 1 })),
    );
    await addButton(wrapper).trigger('click');
    await flushPromises();
    expect(store.state.cart.items).toHaveLength(10);
    expect(toast).toHaveBeenCalledWith('Tu carrito ya tiene 10 obras distintas');
  });

  it('starts every work at one copy', async () => {
    const aurora = aProduct();
    const luna = aProduct({ id: 'p2', slug: 'luna', name: 'Luna' });
    const getProduct = vi
      .fn()
      .mockImplementation(async (slug: string) => (slug === 'luna' ? luna : aurora));
    const { store } = aStore({ api: fakeApi({ getProduct }) });
    const { wrapper, router } = await renderWithStore(ProductView, {
      route: '/obras/aurora',
      store,
    });
    await wrapper.get('[aria-label="Agregar una copia"]').trigger('click');
    expect(wrapper.get('[aria-live="polite"]').text()).toBe('Cantidad: 2');
    await router.push('/obras/luna');
    await flushPromises();
    expect(wrapper.get('h1').text()).toBe('Luna');
    expect(wrapper.get('[aria-live="polite"]').text()).toBe('Cantidad: 1');
  });

  it('shows the queued notice once', async () => {
    const store = storeWith();
    await store.dispatch('ui/queueNotice', 'Quedan menos láminas de las que pediste');
    await renderWithStore(ProductView, { route: '/obras/aurora', store });
    expect(toast).toHaveBeenCalledTimes(1);
    expect(toast).toHaveBeenCalledWith('Quedan menos láminas de las que pediste');
    expect(store.state.ui.pendingNotice).toBeNull();
  });

  it('shows a notice queued while mounted', async () => {
    const store = storeWith();
    await renderWithStore(ProductView, { route: '/obras/aurora', store });
    expect(toast).not.toHaveBeenCalled();
    await store.dispatch('ui/queueNotice', 'Se agotó');
    await flushPromises();
    expect(toast).toHaveBeenCalledTimes(1);
    expect(toast).toHaveBeenCalledWith('Se agotó');
  });

  it('shows the 404 view for an unknown slug', async () => {
    const api = fakeApi({ getProduct: vi.fn().mockRejectedValue(anApiError(404, 'NOT_FOUND')) });
    const { wrapper } = await renderWithStore(ProductView, {
      route: '/obras/nada',
      store: aStore({ api }).store,
    });
    expect(wrapper.get('h1').text()).toBe('Esta página no existe');
    expect(wrapper.find('a[href="/"]').exists()).toBe(true);
  });

  it('shows a retryable error for other failures', async () => {
    const getProduct = vi
      .fn()
      .mockRejectedValueOnce(anApiError(500, 'X'))
      .mockResolvedValue(aProduct());
    const { wrapper } = await renderWithStore(ProductView, {
      route: '/obras/aurora',
      store: aStore({ api: fakeApi({ getProduct }) }).store,
    });
    expect(wrapper.text()).toContain('No pudimos cargar la obra');
    await wrapper.get('[data-testid="retry"]').trigger('click');
    await vi.waitFor(() => expect(wrapper.get('h1').text()).toBe('Aurora'));
  });

  it('shows a loading state while the work is pending', async () => {
    const getProduct = vi.fn().mockReturnValue(new Promise(() => {}));
    const { wrapper } = await renderWithStore(ProductView, {
      route: '/obras/aurora',
      store: aStore({ api: fakeApi({ getProduct }) }).store,
    });
    expect(wrapper.text()).toContain('Cargando obra');
  });

  it('renders the detail skeleton as a busy status while the work is pending', async () => {
    const getProduct = vi.fn().mockReturnValue(new Promise(() => {}));
    const { wrapper } = await renderWithStore(ProductView, {
      route: '/obras/aurora',
      store: aStore({ api: fakeApi({ getProduct }) }).store,
    });
    const status = wrapper.get('[role="status"][aria-busy="true"]');
    expect(status.text()).toContain('Cargando obra…');
    expect(status.find('[data-slot="skeleton"].aspect-square').exists()).toBe(true);
    expect(status.get('.sr-only').text()).toBe('Cargando obra…');
    expect(wrapper.find('main').exists()).toBe(true);
    expect(wrapper.get('main').attributes('role')).toBeUndefined();
    expect(wrapper.find('h1').exists()).toBe(false);
    const loaded = await renderWithStore(ProductView, {
      route: '/obras/aurora',
      store: storeWith(),
    });
    expect(wrapper.get('main').attributes('class')).toBe(
      loaded.wrapper.get('main').attributes('class'),
    );
  });

  it('hides the delivery line when the options cannot be loaded', async () => {
    const api = fakeApi({
      getProduct: vi.fn().mockResolvedValue(aProduct()),
      getDeliveryOptions: vi.fn().mockRejectedValue(new Error('x')),
    });
    const { wrapper } = await renderWithStore(ProductView, {
      route: '/obras/aurora',
      store: aStore({ api }).store,
    });
    expect(wrapper.text()).not.toContain('resto del país');
    expect(wrapper.get('h1').text()).toBe('Aurora');
  });

  describe('back link', () => {
    const histories: RouterHistory[] = [];

    async function renderBack(route: string) {
      const rendered = await renderWithStore(ProductView, {
        route,
        store: storeWith(aProduct({ slug: 'gato-barista' })),
        history: createWebHistory(),
        attach: true,
      });
      histories.push(rendered.router.options.history);
      return rendered;
    }

    function recordClick(wrapper: VueWrapper) {
      const seen: { defaultPrevented: boolean }[] = [];
      const record = (event: Event) => {
        seen.push({ defaultPrevented: event.defaultPrevented });
        event.preventDefault();
      };
      document.addEventListener('click', record);
      onTestFinished(() => document.removeEventListener('click', record));
      onTestFinished(() => wrapper.unmount());
      return seen;
    }

    beforeEach(() => {
      window.history.replaceState(null, '', '/');
    });

    afterEach(() => {
      while (histories.length > 0) histories.pop()?.destroy();
    });

    it('returns to the collection through history when it came from there', async () => {
      const { wrapper, router } = await renderBack('/?q=gato');
      await router.push('/obras/gato-barista');
      await flushPromises();
      await wrapper.get('a[href="/"]').trigger('click');
      await vi.waitFor(() => expect(router.currentRoute.value.fullPath).toBe('/?q=gato'));
    });

    it('leaves modified clicks to the browser', async () => {
      const { wrapper, router } = await renderBack('/?q=gato');
      await router.push('/obras/gato-barista');
      await flushPromises();
      const back = vi.spyOn(router, 'back');
      const clicks = recordClick(wrapper);
      await wrapper.get('a[href="/"]').trigger('click', { metaKey: true });
      await flushPromises();
      expect(clicks).toEqual([{ defaultPrevented: false }]);
      expect(back).not.toHaveBeenCalled();
      expect(router.currentRoute.value.fullPath).toBe('/obras/gato-barista');
    });

    it('leaves non-primary buttons to the browser', async () => {
      const { wrapper, router } = await renderBack('/?q=gato');
      await router.push('/obras/gato-barista');
      await flushPromises();
      const back = vi.spyOn(router, 'back');
      const clicks = recordClick(wrapper);
      await wrapper.get('a[href="/"]').trigger('click', { button: 1 });
      await flushPromises();
      expect(clicks).toEqual([{ defaultPrevented: false }]);
      expect(back).not.toHaveBeenCalled();
      expect(router.currentRoute.value.fullPath).toBe('/obras/gato-barista');
    });

    it('links to the collection when the work was opened directly', async () => {
      const { wrapper, router } = await renderBack('/obras/gato-barista');
      const back = vi.spyOn(router, 'back');
      await wrapper.get('a[href="/"]').trigger('click');
      await vi.waitFor(() => expect(router.currentRoute.value.fullPath).toBe('/'));
      expect(back).not.toHaveBeenCalled();
    });
  });

  describe('cancellation', () => {
    function pendingProducts() {
      const signals: Record<string, AbortSignal> = {};
      const releases: Record<string, (product: ReturnType<typeof aProduct>) => void> = {};
      const getProduct = vi.fn().mockImplementation(
        (slug: string, options?: { signal?: AbortSignal }) =>
          new Promise((resolve, reject) => {
            const signal = options?.signal as AbortSignal;
            signals[slug] = signal;
            releases[slug] = resolve;
            signal.addEventListener('abort', () => reject(new RequestAbortedError()));
          }),
      );
      return { getProduct, signals, releases };
    }

    it('changing the slug aborts the pending load and renders the second product', async () => {
      const { getProduct, signals, releases } = pendingProducts();
      const { store } = aStore({ api: fakeApi({ getProduct }) });
      const { wrapper, router } = await renderWithStore(ProductView, {
        route: '/obras/aurora',
        store,
      });
      expect(signals.aurora.aborted).toBe(false);
      await router.push('/obras/luna');
      await flushPromises();
      expect(signals.aurora.aborted).toBe(true);
      releases.luna(aProduct({ id: 'p2', slug: 'luna', name: 'Luna' }));
      await flushPromises();
      expect(wrapper.get('h1').text()).toBe('Luna');
      expect(store.state.catalog.notFound).toBe(false);
      expect(store.state.catalog.current?.slug).toBe('luna');
    });

    it('unmounting aborts the pending load and skips the follow-up steps', async () => {
      const { getProduct, signals } = pendingProducts();
      const { store } = aStore({ api: fakeApi({ getProduct }) });
      const { wrapper } = await renderWithStore(ProductView, { route: '/obras/aurora', store });
      wrapper.unmount();
      await flushPromises();
      expect(signals.aurora.aborted).toBe(true);
      expect(store.state.catalog.current).toBeNull();
      expect(store.state.catalog.notFound).toBe(false);
    });

    it('retry aborts a pending load before starting a new one', async () => {
      const { getProduct, signals } = pendingProducts();
      const { store } = aStore({ api: fakeApi({ getProduct }) });
      const { wrapper } = await renderWithStore(ProductView, { route: '/obras/aurora', store });
      store.commit('catalog/SET_STATUS', { status: 'error', error: 'falló' });
      await wrapper.vm.$nextTick();
      const first = signals.aurora;
      expect(first.aborted).toBe(false);
      await wrapper.get('[data-testid="retry"]').trigger('click');
      expect(getProduct).toHaveBeenCalledTimes(2);
      expect(first.aborted).toBe(true);
      expect(signals.aurora.aborted).toBe(false);
      wrapper.unmount();
      expect(signals.aurora.aborted).toBe(true);
    });
  });
});
