import { fakeApi } from '@tests/support/factories/api.fake';
import { anApiError } from '@tests/support/factories/api-error.factory';
import { aProduct } from '@tests/support/factories/product.factory';
import { aStore } from '@tests/support/factories/store.factory';
import { renderWithStore } from '@tests/support/render';
import { flushPromises } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RequestAbortedError } from '@/services/api/request-aborted.error';
import type { Product } from '@/services/types/product';
import CollectionView from '@/views/CollectionView.vue';

const toast = vi.hoisted(() => vi.fn());
vi.mock('vue-sonner', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-sonner')>()),
  toast,
}));

describe('CollectionView', () => {
  beforeEach(() => {
    toast.mockReset();
  });

  it('shows the queued notice once', async () => {
    const { store } = aStore({ api: fakeApi({ listProducts: vi.fn().mockResolvedValue([]) }) });
    await store.dispatch('ui/queueNotice', 'Aurora: la copia #4 es tuya.');
    await renderWithStore(CollectionView, { store });
    expect(toast).toHaveBeenCalledTimes(1);
    expect(toast).toHaveBeenCalledWith('Aurora: la copia #4 es tuya.');
    expect(store.state.ui.pendingNotice).toBeNull();
  });

  it('shows a notice queued while mounted', async () => {
    const { store } = aStore({ api: fakeApi({ listProducts: vi.fn().mockResolvedValue([]) }) });
    await renderWithStore(CollectionView, { store });
    expect(toast).not.toHaveBeenCalled();
    await store.dispatch('ui/queueNotice', 'Aurora: la copia #4 es tuya.');
    await flushPromises();
    expect(toast).toHaveBeenCalledWith('Aurora: la copia #4 es tuya.');
  });

  it('lists products with price and stock label', async () => {
    const api = fakeApi({
      listProducts: vi
        .fn()
        .mockResolvedValue([
          aProduct({ stock: 7 }),
          aProduct({ id: 'p2', slug: 'luna', name: 'Luna', stock: 2 }),
          aProduct({ id: 'p3', slug: 'sol', name: 'Sol', stock: 0 }),
        ]),
    });
    const { wrapper } = await renderWithStore(CollectionView, { store: aStore({ api }).store });
    expect(wrapper.get('h1').text()).toBe('Ilustraciones curiosas de café');
    expect(wrapper.text()).toContain(
      'Láminas numeradas en ediciones limitadas. Envío a toda Colombia.',
    );
    const cards = wrapper.findAll('a[href^="/obras/"]');
    expect(cards).toHaveLength(3);
    expect(cards[0]?.attributes('href')).toBe('/obras/aurora');
    expect(cards[0]?.text()).toContain('$90.000');
    expect(cards[0]?.text()).toContain('Quedan 7');
    expect(cards[1]?.text()).toContain('¡Últimas 2!');
    expect(cards[2]?.text()).toContain('Agotada');
    const image = cards[0]?.get('img');
    expect(image?.attributes('alt')).toBe('Aurora');
    expect(image?.attributes('width')).toBe('512');
    expect(image?.attributes('height')).toBe('512');
    expect(image?.attributes('loading')).toBe('lazy');
    expect(image?.classes()).toContain('pixelated');
  });

  it('shows an error with a retry that reloads', async () => {
    const listProducts = vi
      .fn()
      .mockRejectedValueOnce(anApiError(500, 'X'))
      .mockResolvedValue([aProduct()]);
    const { wrapper } = await renderWithStore(CollectionView, {
      store: aStore({ api: fakeApi({ listProducts }) }).store,
    });
    expect(wrapper.text()).toContain('No pudimos cargar la colección');
    await wrapper.get('button').trigger('click');
    await vi.waitFor(() => expect(wrapper.text()).toContain('Aurora'));
    expect(listProducts).toHaveBeenCalledTimes(2);
  });

  it('shows a loading state while the list is pending', async () => {
    const listProducts = vi.fn().mockReturnValue(new Promise(() => {}));
    const { wrapper } = await renderWithStore(CollectionView, {
      store: aStore({ api: fakeApi({ listProducts }) }).store,
    });
    expect(wrapper.text()).toContain('Cargando obras');
  });

  describe('loading states', () => {
    const pending = () => vi.fn().mockReturnValue(new Promise(() => {}));

    it('shows eight card skeletons in a status region on an empty store', async () => {
      const { wrapper } = await renderWithStore(CollectionView, {
        store: aStore({ api: fakeApi({ listProducts: pending() }) }).store,
      });
      const status = wrapper.get('[role="status"][aria-busy="true"]');
      expect(status.findAll('.aspect-square')).toHaveLength(8);
      expect(status.text()).toContain('Cargando obras…');
      expect(status.get('.sr-only').text()).toBe('Cargando obras…');
      expect(wrapper.findAll('a[href^="/obras/"]')).toHaveLength(0);
    });

    it('renders cached products right away while a new load is pending', async () => {
      const { store } = aStore({ api: fakeApi({ listProducts: pending() }) });
      store.commit('catalog/SET_PRODUCTS', [aProduct()]);
      const { wrapper } = await renderWithStore(CollectionView, { store });
      expect(wrapper.findAll('a[href^="/obras/"]')).toHaveLength(1);
      expect(wrapper.find('[role="status"]').exists()).toBe(false);
    });

    it('keeps the grid when a refresh fails with cached products', async () => {
      const listProducts = vi.fn().mockRejectedValue(anApiError(500, 'X'));
      const { store } = aStore({ api: fakeApi({ listProducts }) });
      store.commit('catalog/SET_PRODUCTS', [aProduct()]);
      const { wrapper } = await renderWithStore(CollectionView, { store });
      expect(listProducts).toHaveBeenCalled();
      expect(store.state.catalog.status).toBe('error');
      expect(wrapper.findAll('a[href^="/obras/"]')).toHaveLength(1);
      expect(wrapper.text()).not.toContain('Reintentar');
    });

    it('shows the error and retry when the store is empty and the load fails', async () => {
      const listProducts = vi.fn().mockRejectedValue(anApiError(500, 'X'));
      const { wrapper } = await renderWithStore(CollectionView, {
        store: aStore({ api: fakeApi({ listProducts }) }).store,
      });
      expect(wrapper.text()).toContain('No pudimos cargar la colección');
      expect(wrapper.text()).toContain('Reintentar');
    });
  });

  describe('after entering a single work directly', () => {
    const seeded = (listProducts: () => Promise<Product[]>) => {
      const api = fakeApi({ listProducts, getProduct: vi.fn().mockResolvedValue(aProduct()) });
      return aStore({ api }).store;
    };

    it('shows the skeleton and no card while the list is pending', async () => {
      const store = seeded(() => new Promise<Product[]>(() => {}));
      await store.dispatch('catalog/fetchProduct', { slug: 'aurora' });
      const { wrapper } = await renderWithStore(CollectionView, { store });
      expect(wrapper.find('[role="status"]').exists()).toBe(true);
      expect(wrapper.findAll('a[href^="/obras/"]')).toHaveLength(0);
    });

    it('shows the error and retry, and no card, when the list is rejected', async () => {
      const store = seeded(() => Promise.reject(anApiError(500, 'X')));
      await store.dispatch('catalog/fetchProduct', { slug: 'aurora' });
      const { wrapper } = await renderWithStore(CollectionView, { store });
      expect(wrapper.text()).toContain('No pudimos cargar la colección');
      expect(wrapper.text()).toContain('Reintentar');
      expect(wrapper.findAll('a[href^="/obras/"]')).toHaveLength(0);
    });
  });

  it('renders an empty grid and no status when the list resolves empty', async () => {
    const { wrapper } = await renderWithStore(CollectionView, {
      store: aStore({ api: fakeApi({ listProducts: vi.fn().mockResolvedValue([]) }) }).store,
    });
    expect(wrapper.find('[role="status"]').exists()).toBe(false);
    expect(wrapper.findAll('a[href^="/obras/"]')).toHaveLength(0);
  });

  describe('cancellation', () => {
    function abortableList() {
      const signals: AbortSignal[] = [];
      const listProducts = vi.fn().mockImplementation(
        (options?: { signal?: AbortSignal }) =>
          new Promise((_resolve, reject) => {
            const signal = options?.signal as AbortSignal;
            signals.push(signal);
            signal.addEventListener('abort', () => reject(new RequestAbortedError()));
          }),
      );
      return { listProducts, signals };
    }

    it('unmounting aborts the pending load and mounting again renders the products', async () => {
      const { listProducts, signals } = abortableList();
      const { store } = aStore({ api: fakeApi({ listProducts }) });
      const first = await renderWithStore(CollectionView, { store });
      expect(signals[0].aborted).toBe(false);
      first.wrapper.unmount();
      expect(signals[0].aborted).toBe(true);
      listProducts.mockResolvedValue([aProduct()]);
      const second = await renderWithStore(CollectionView, { store });
      await vi.waitFor(() => expect(second.wrapper.text()).toContain('Aurora'));
    });

    it('retry aborts any pending load before starting a new one', async () => {
      const { listProducts, signals } = abortableList();
      const { store } = aStore({ api: fakeApi({ listProducts }) });
      const { wrapper } = await renderWithStore(CollectionView, { store });
      expect(signals).toHaveLength(1);
      store.commit('catalog/SET_STATUS', { status: 'error', error: 'falló' });
      await wrapper.vm.$nextTick();
      await wrapper.get('button').trigger('click');
      expect(signals).toHaveLength(2);
      expect(signals[0].aborted).toBe(true);
      expect(signals[1].aborted).toBe(false);
      wrapper.unmount();
      expect(signals[1].aborted).toBe(true);
    });
  });
});
