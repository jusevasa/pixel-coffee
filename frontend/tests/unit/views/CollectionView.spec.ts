import { fakeApi } from '@tests/support/factories/api.fake';
import { anApiError } from '@tests/support/factories/api-error.factory';
import { aProduct } from '@tests/support/factories/product.factory';
import { aStore } from '@tests/support/factories/store.factory';
import { renderWithStore } from '@tests/support/render';
import { flushPromises, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RouterView } from 'vue-router';
import { RequestAbortedError } from '@/services/api/request-aborted.error';
import type { Product } from '@/services/types/product';
import CollectionView from '@/views/CollectionView.vue';

const toast = vi.hoisted(() => vi.fn());
vi.mock('vue-sonner', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-sonner')>()),
  toast,
}));

function gridCards(wrapper: VueWrapper) {
  return wrapper.findAll('[data-testid="collection-grid"] a[href^="/obras/"]');
}

function resultsStatus(wrapper: VueWrapper) {
  return wrapper.get('[data-testid="results-status"]');
}

function buttonNamed(wrapper: VueWrapper, name: string) {
  const found = wrapper.findAll('button').find((button) => button.text() === name);
  if (!found) throw new Error(`No button named ${name}`);
  return found;
}

function catalogOfEight(): Product[] {
  const names = [
    'Tinto espacial',
    'Moka cohete',
    'Colibrí cafetero',
    'Gato barista',
    'Chiva cafetera',
    'Prensa submarina',
    'Grano dormilón',
    'Grano vueltiao',
  ];
  return names.map((name, index) =>
    aProduct({
      id: `p${index + 1}`,
      slug: `obra-${index + 1}`,
      name,
      stock: index === 7 ? 2 : 10,
    }),
  );
}

function searchApi(results: Product[] = []) {
  return fakeApi({
    listProducts: vi.fn().mockResolvedValue(catalogOfEight()),
    searchProducts: vi.fn().mockResolvedValue(results),
  });
}

function abortableSearch() {
  const signals: AbortSignal[] = [];
  const resolvers: ((products: Product[]) => void)[] = [];
  const searchProducts = vi.fn().mockImplementation(
    (_filters: unknown, options?: { signal?: AbortSignal }) =>
      new Promise<Product[]>((resolve, reject) => {
        const signal = options?.signal as AbortSignal;
        signals.push(signal);
        resolvers.push(resolve);
        signal.addEventListener('abort', () => reject(new RequestAbortedError()));
      }),
  );
  return { searchProducts, signals, resolvers };
}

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
    const cards = gridCards(wrapper);
    expect(cards).toHaveLength(3);
    expect(cards[0]?.attributes('href')).toBe('/obras/aurora');
    expect(cards[0]?.text()).toContain('$90.000');
    expect(cards[0]?.text()).toContain('Quedan 7');
    expect(cards[1]?.text()).toContain('¡Últimas 2!');
    expect(cards[2]?.text()).toContain('Agotada');
    const image = cards[0]?.get('img');
    expect(image?.attributes('alt')).toBe('');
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
    await buttonNamed(wrapper, 'Reintentar').trigger('click');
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
      expect(gridCards(wrapper)).toHaveLength(0);
    });

    it('renders cached products right away while a new load is pending', async () => {
      const { store } = aStore({ api: fakeApi({ listProducts: pending() }) });
      store.commit('catalog/SET_PRODUCTS', [aProduct()]);
      const { wrapper } = await renderWithStore(CollectionView, { store });
      expect(gridCards(wrapper)).toHaveLength(1);
      expect(wrapper.find('[aria-busy="true"]').exists()).toBe(false);
      expect(resultsStatus(wrapper).text()).toBe('');
    });

    it('keeps the grid when a refresh fails with cached products', async () => {
      const listProducts = vi.fn().mockRejectedValue(anApiError(500, 'X'));
      const { store } = aStore({ api: fakeApi({ listProducts }) });
      store.commit('catalog/SET_PRODUCTS', [aProduct()]);
      const { wrapper } = await renderWithStore(CollectionView, { store });
      expect(listProducts).toHaveBeenCalled();
      expect(store.state.catalog.status).toBe('error');
      expect(gridCards(wrapper)).toHaveLength(1);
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
      expect(wrapper.find('[role="status"][aria-busy="true"]').exists()).toBe(true);
      expect(gridCards(wrapper)).toHaveLength(0);
    });

    it('shows the error and retry, and no card, when the list is rejected', async () => {
      const store = seeded(() => Promise.reject(anApiError(500, 'X')));
      await store.dispatch('catalog/fetchProduct', { slug: 'aurora' });
      const { wrapper } = await renderWithStore(CollectionView, { store });
      expect(wrapper.text()).toContain('No pudimos cargar la colección');
      expect(wrapper.text()).toContain('Reintentar');
      expect(gridCards(wrapper)).toHaveLength(0);
    });
  });

  it('renders an empty grid and an empty status when the list resolves empty', async () => {
    const { wrapper } = await renderWithStore(CollectionView, {
      store: aStore({ api: fakeApi({ listProducts: vi.fn().mockResolvedValue([]) }) }).store,
    });
    expect(wrapper.find('[aria-busy="true"]').exists()).toBe(false);
    expect(resultsStatus(wrapper).text()).toBe('');
    expect(gridCards(wrapper)).toHaveLength(0);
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
      await buttonNamed(wrapper, 'Reintentar').trigger('click');
      expect(signals).toHaveLength(2);
      expect(signals[0].aborted).toBe(true);
      expect(signals[1].aborted).toBe(false);
      wrapper.unmount();
      expect(signals[1].aborted).toBe(true);
    });
  });

  describe('home and search', () => {
    it('shows the hero, the strip and the whole catalog on the plain home', async () => {
      const api = searchApi();
      const { wrapper } = await renderWithStore(CollectionView, {
        store: aStore({ api }).store,
      });
      expect(wrapper.get('[data-testid="home-hero"]').text()).toContain(
        'Ocho obras, cada copia con su número.',
      );
      expect(wrapper.get('[data-testid="last-copies"]').text()).toContain(
        'Grano vueltiao · quedan 2',
      );
      expect(gridCards(wrapper)).toHaveLength(8);
      expect(api.searchProducts).not.toHaveBeenCalled();
      expect(buttonNamed(wrapper, 'Todas').attributes('aria-pressed')).toBe('true');
      expect(wrapper.find('h1').text()).toBe('Café en píxeles, para tu pared');
    });

    it('searches by text and swaps the hero for the results', async () => {
      const colibri = aProduct({ id: 'c', slug: 'colibri-cafetero', name: 'Colibrí cafetero' });
      const api = searchApi([colibri]);
      const { wrapper } = await renderWithStore(CollectionView, {
        store: aStore({ api }).store,
        route: '/?q=colibri',
      });
      expect(api.searchProducts).toHaveBeenCalledWith(
        { q: 'colibri' },
        expect.objectContaining({ signal: expect.any(AbortSignal) }),
      );
      expect(gridCards(wrapper).map((card) => card.text())).toEqual([
        expect.stringContaining('Colibrí cafetero'),
      ]);
      expect(wrapper.find('[data-testid="home-hero"]').exists()).toBe(false);
      expect(wrapper.find('[data-testid="last-copies"]').exists()).toBe(false);
      expect(resultsStatus(wrapper).attributes('role')).toBe('status');
      expect(resultsStatus(wrapper).text()).toBe('1 obra encontrada');
    });

    it('keeps the hero when only a chip filter is on', async () => {
      const api = searchApi([aProduct({ id: 'l', slug: 'l', name: 'Luna', stock: 2 })]);
      const { wrapper } = await renderWithStore(CollectionView, {
        store: aStore({ api }).store,
        route: '/?availability=low',
      });
      expect(api.searchProducts).toHaveBeenCalledWith({ availability: 'low' }, expect.anything());
      expect(wrapper.find('[data-testid="home-hero"]').exists()).toBe(true);
      expect(buttonNamed(wrapper, 'Últimas copias').attributes('aria-pressed')).toBe('true');
    });

    it('replaces the route and searches when a chip is clicked', async () => {
      const api = searchApi([aProduct({ id: 'l', slug: 'l', name: 'Luna' })]);
      const { wrapper, router } = await renderWithStore(CollectionView, {
        store: aStore({ api }).store,
      });
      const replace = vi.spyOn(router, 'replace');
      await buttonNamed(wrapper, 'Hasta $70.000').trigger('click');
      await flushPromises();
      expect(replace).toHaveBeenCalledTimes(1);
      expect(router.currentRoute.value.query).toEqual({ maxPriceInCents: '7000000' });
      expect(api.searchProducts).toHaveBeenCalledWith(
        { maxPriceInCents: 7000000 },
        expect.anything(),
      );
    });

    it('explains an empty search and clears it back to the catalog', async () => {
      const api = searchApi([]);
      const { wrapper, router } = await renderWithStore(CollectionView, {
        store: aStore({ api }).store,
        route: '/?q=zzz',
      });
      expect(wrapper.text()).toContain('No encontramos obras con «zzz»');
      expect(resultsStatus(wrapper).text()).toBe('No encontramos obras con «zzz»');
      await buttonNamed(wrapper, 'Limpiar búsqueda').trigger('click');
      await flushPromises();
      expect(router.currentRoute.value.fullPath).toBe('/');
      expect(gridCards(wrapper)).toHaveLength(8);
      expect(resultsStatus(wrapper).text()).toBe('');
    });

    it('announces an empty chip filter in the status', async () => {
      const { wrapper } = await renderWithStore(CollectionView, {
        store: aStore({ api: searchApi([]) }).store,
        route: '/?availability=low',
      });
      expect(resultsStatus(wrapper).text()).toBe('No hay obras con estos filtros');
    });

    it('shows no message for an empty unfiltered catalog', async () => {
      const api = fakeApi({ listProducts: vi.fn().mockResolvedValue([]) });
      const { wrapper } = await renderWithStore(CollectionView, { store: aStore({ api }).store });
      expect(wrapper.text()).not.toContain('No hay obras');
      expect(wrapper.find('[data-testid="collection-grid"]').exists()).toBe(true);
      expect(wrapper.find('[data-testid="last-copies"]').exists()).toBe(false);
    });

    it('ignores invalid filters in the URL', async () => {
      const api = searchApi();
      const { wrapper } = await renderWithStore(CollectionView, {
        store: aStore({ api }).store,
        route: '/?availability=pronto&maxPriceInCents=abc',
      });
      expect(api.searchProducts).not.toHaveBeenCalled();
      expect(gridCards(wrapper)).toHaveLength(8);
      expect(wrapper.text()).not.toContain('No pudimos');
    });

    it('opens a working filtered home from a hand-edited link with a long q', async () => {
      const api = searchApi([aProduct({ id: 'a', slug: 'a', name: 'Aurora' })]);
      const { wrapper } = await renderWithStore(CollectionView, {
        store: aStore({ api }).store,
        route: `/?availability=pronto&maxPriceInCents=abc&q=${'a'.repeat(80)}`,
      });
      expect(api.searchProducts).toHaveBeenCalledTimes(1);
      expect(api.searchProducts).toHaveBeenCalledWith(
        { q: 'a'.repeat(60) },
        expect.objectContaining({ signal: expect.any(AbortSignal) }),
      );
      expect(gridCards(wrapper)).toHaveLength(1);
      expect(wrapper.text()).not.toContain('No pudimos');
    });

    it('keeps the chips working when the cut splits an emoji', async () => {
      const api = searchApi([aProduct({ id: 'a', slug: 'a', name: 'Aurora' })]);
      const { wrapper, router } = await renderWithStore(CollectionView, {
        store: aStore({ api }).store,
        route: `/?q=${'a'.repeat(59)}😀${'b'.repeat(20)}`,
      });
      await buttonNamed(wrapper, 'Disponibles').trigger('click');
      await flushPromises();
      expect(router.currentRoute.value.query).toEqual({
        q: 'a'.repeat(59),
        availability: 'available',
      });
      expect(api.searchProducts).toHaveBeenLastCalledWith(
        { q: 'a'.repeat(59), availability: 'available' },
        expect.anything(),
      );
    });

    it('shows the results of the latest query when an earlier answer arrives late', async () => {
      const { searchProducts, signals, resolvers } = abortableSearch();
      const api = fakeApi({
        listProducts: vi.fn().mockResolvedValue(catalogOfEight()),
        searchProducts,
      });
      const { wrapper, router } = await renderWithStore(CollectionView, {
        store: aStore({ api }).store,
        route: '/?q=gat',
      });
      await router.replace({ name: 'collection', query: { q: 'gato' } });
      await flushPromises();
      expect(signals[0]?.aborted).toBe(true);
      resolvers[1]?.([aProduct({ id: 'g', slug: 'gato-barista', name: 'Gato barista' })]);
      resolvers[0]?.([aProduct({ id: 'x', slug: 'gatito', name: 'Gatito viejo' })]);
      await flushPromises();
      expect(gridCards(wrapper).map((card) => card.text())).toEqual([
        expect.stringContaining('Gato barista'),
      ]);
    });

    it('leaves no skeleton or busy flag after a pending search is abandoned and repeated', async () => {
      const gato = aProduct({ id: 'g', slug: 'gato-barista', name: 'Gato barista' });
      const searchProducts = vi
        .fn()
        .mockImplementationOnce(
          (_filters: unknown, options?: { signal?: AbortSignal }) =>
            new Promise<Product[]>((_resolve, reject) => {
              options?.signal?.addEventListener('abort', () => reject(new RequestAbortedError()));
            }),
        )
        .mockResolvedValue([gato]);
      const api = fakeApi({
        listProducts: vi.fn().mockResolvedValue(catalogOfEight()),
        searchProducts,
      });
      const { wrapper, router, store } = await renderWithStore(CollectionView, {
        store: aStore({ api }).store,
        route: '/?q=gato',
      });
      expect(wrapper.text()).toContain('Cargando obras');
      await router.replace('/');
      await flushPromises();
      expect(store.state.search.status).toBe('idle');
      expect(wrapper.find('[aria-busy="true"]').exists()).toBe(false);
      await router.replace('/?q=gato');
      await flushPromises();
      expect(gridCards(wrapper).map((card) => card.text())).toEqual([
        expect.stringContaining('Gato barista'),
      ]);
      expect(wrapper.find('[aria-busy="true"]').exists()).toBe(false);
      expect(wrapper.text()).not.toContain('Cargando obras');
    });

    it('marks the grid busy while a new search keeps the old results', async () => {
      const first = [aProduct({ id: 'a', slug: 'a', name: 'Antes' })];
      const searchProducts = vi
        .fn()
        .mockResolvedValueOnce(first)
        .mockReturnValueOnce(new Promise(() => {}));
      const api = fakeApi({
        listProducts: vi.fn().mockResolvedValue(catalogOfEight()),
        searchProducts,
      });
      const { wrapper, router } = await renderWithStore(CollectionView, {
        store: aStore({ api }).store,
        route: '/?q=a',
      });
      expect(
        wrapper.get('[data-testid="collection-grid"]').attributes('aria-busy'),
      ).toBeUndefined();
      await router.replace('/?q=ab');
      await flushPromises();
      const grid = wrapper.get('[data-testid="collection-grid"]');
      expect(grid.attributes('aria-busy')).toBe('true');
      expect(gridCards(wrapper)).toHaveLength(1);
    });

    it('shows a search error and retries the search', async () => {
      const searchProducts = vi
        .fn()
        .mockRejectedValueOnce(anApiError(500, 'X'))
        .mockResolvedValue([aProduct({ id: 'g', slug: 'g', name: 'Gato barista' })]);
      const api = fakeApi({
        listProducts: vi.fn().mockResolvedValue(catalogOfEight()),
        searchProducts,
      });
      const { wrapper } = await renderWithStore(CollectionView, {
        store: aStore({ api }).store,
        route: '/?q=gato',
      });
      expect(wrapper.text()).toContain('No pudimos buscar las obras. Intenta de nuevo.');
      await buttonNamed(wrapper, 'Reintentar').trigger('click');
      await flushPromises();
      expect(searchProducts).toHaveBeenCalledTimes(2);
      expect(gridCards(wrapper)).toHaveLength(1);
    });

    it('shows the skeleton, not old results, when remounted on another search after leaving', async () => {
      const gato = aProduct({ id: 'g', slug: 'gato-barista', name: 'Gato barista' });
      const searchProducts = vi
        .fn()
        .mockResolvedValueOnce([gato])
        .mockReturnValueOnce(new Promise(() => {}));
      const { store } = aStore({
        api: fakeApi({ listProducts: vi.fn().mockResolvedValue(catalogOfEight()), searchProducts }),
      });
      const first = await renderWithStore(RouterView, { store, route: '/?q=gato' });
      expect(gridCards(first.wrapper)).toHaveLength(1);
      await first.router.push('/pedidos/abc');
      await flushPromises();
      first.wrapper.unmount();
      const second = await renderWithStore(CollectionView, { store, route: '/?q=moka' });
      expect(second.wrapper.text()).toContain('Cargando obras');
      expect(gridCards(second.wrapper)).toHaveLength(0);
      expect(resultsStatus(second.wrapper).text()).toBe('');
    });

    it('shows the skeleton, not old results, when a work page searches something else', async () => {
      const gato = aProduct({ id: 'g', slug: 'gato-barista', name: 'Gato barista' });
      const searchProducts = vi
        .fn()
        .mockResolvedValueOnce([gato])
        .mockReturnValueOnce(new Promise(() => {}));
      const { store } = aStore({
        api: fakeApi({
          listProducts: vi.fn().mockResolvedValue(catalogOfEight()),
          searchProducts,
          getProduct: vi.fn().mockResolvedValue(gato),
        }),
      });
      const first = await renderWithStore(RouterView, { store, route: '/?q=gato' });
      await first.router.push('/obras/gato-barista');
      await flushPromises();
      await first.router.push('/?q=moka');
      await flushPromises();
      expect(first.wrapper.text()).toContain('Cargando obras');
      expect(gridCards(first.wrapper)).toHaveLength(0);
    });

    it('keeps the results when coming back from a work to the same search', async () => {
      const gato = aProduct({ id: 'g', slug: 'gato-barista', name: 'Gato barista' });
      const searchProducts = vi
        .fn()
        .mockResolvedValueOnce([gato])
        .mockReturnValueOnce(new Promise(() => {}));
      const { store } = aStore({
        api: fakeApi({
          listProducts: vi.fn().mockResolvedValue(catalogOfEight()),
          searchProducts,
          getProduct: vi.fn().mockResolvedValue(gato),
        }),
      });
      const first = await renderWithStore(RouterView, { store, route: '/?q=gato' });
      await first.router.push('/obras/gato-barista');
      await flushPromises();
      await first.router.push('/?q=gato');
      await flushPromises();
      expect(gridCards(first.wrapper)).toHaveLength(1);
    });

    describe('leaving the collection', () => {
      async function searchedCollection() {
        const gato = aProduct({ id: 'g', slug: 'gato-barista', name: 'Gato barista' });
        const api = fakeApi({
          listProducts: vi.fn().mockResolvedValue(catalogOfEight()),
          searchProducts: vi.fn().mockResolvedValue([gato]),
          getProduct: vi.fn().mockResolvedValue(gato),
        });
        const { store } = aStore({ api });
        const rendered = await renderWithStore(RouterView, { store, route: '/?q=gato' });
        expect(store.state.search.results).toHaveLength(1);
        return { ...rendered, store };
      }

      it('keeps the search results when going to a work', async () => {
        const { router, store } = await searchedCollection();
        await router.push('/obras/gato-barista');
        await flushPromises();
        expect(store.state.search.results).toHaveLength(1);
      });

      it('resets the search results when going anywhere else', async () => {
        const { router, store } = await searchedCollection();
        await router.push('/pedidos/abc');
        await flushPromises();
        expect(store.state.search.results).toBeNull();
      });
    });

    it('unmounting aborts the in-flight search', async () => {
      const { searchProducts, signals } = abortableSearch();
      const api = fakeApi({
        listProducts: vi.fn().mockResolvedValue(catalogOfEight()),
        searchProducts,
      });
      const { wrapper } = await renderWithStore(CollectionView, {
        store: aStore({ api }).store,
        route: '/?q=gato',
      });
      expect(signals[0]?.aborted).toBe(false);
      wrapper.unmount();
      expect(signals[0]?.aborted).toBe(true);
    });
  });

  describe('collection heading', () => {
    it('is an h2 under the hero', async () => {
      const { wrapper } = await renderWithStore(CollectionView, {
        store: aStore({ api: searchApi() }).store,
      });
      expect(wrapper.get('#coleccion h2').text()).toBe('Colección');
      expect(wrapper.find('#coleccion h1').exists()).toBe(false);
    });

    it('is the only h1 while a text search hides the hero', async () => {
      const { wrapper } = await renderWithStore(CollectionView, {
        store: aStore({ api: searchApi([aProduct()]) }).store,
        route: '/?q=aurora',
      });
      expect(wrapper.findAll('h1').map((heading) => heading.text())).toEqual(['Colección']);
      expect(wrapper.find('#coleccion h2').exists()).toBe(false);
    });
  });

  describe('browse button', () => {
    const originalScroll = Element.prototype.scrollIntoView;
    const originalMatchMedia = window.matchMedia;

    afterEach(() => {
      Element.prototype.scrollIntoView = originalScroll;
      window.matchMedia = originalMatchMedia;
      vi.restoreAllMocks();
    });

    function stubScroll(reduced: boolean) {
      const scrollIntoView = vi.fn();
      Element.prototype.scrollIntoView = scrollIntoView;
      window.matchMedia = vi.fn().mockReturnValue({ matches: reduced }) as never;
      return scrollIntoView;
    }

    it('scrolls smoothly to the collection and focuses its heading in place', async () => {
      const scrollIntoView = stubScroll(false);
      const focus = vi.spyOn(HTMLElement.prototype, 'focus');
      const { wrapper } = await renderWithStore(CollectionView, {
        store: aStore({ api: searchApi() }).store,
        attach: true,
      });
      await buttonNamed(wrapper, 'Ver colección').trigger('click');
      const heading = wrapper.get('#coleccion h2').element;
      expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
      expect(scrollIntoView.mock.contexts[0]).toBe(document.getElementById('coleccion'));
      expect(focus).toHaveBeenCalledWith({ preventScroll: true });
      expect(focus.mock.contexts.at(-1)).toBe(heading);
      expect(document.activeElement).toBe(heading);
      wrapper.unmount();
    });

    it('does not animate the scroll under reduced motion', async () => {
      const scrollIntoView = stubScroll(true);
      const { wrapper } = await renderWithStore(CollectionView, {
        store: aStore({ api: searchApi() }).store,
        attach: true,
      });
      await buttonNamed(wrapper, 'Ver colección').trigger('click');
      expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'auto', block: 'start' });
      wrapper.unmount();
    });
  });
});
