import { fakeApi } from '@tests/support/factories/api.fake';
import { anApiError } from '@tests/support/factories/api-error.factory';
import { aProduct } from '@tests/support/factories/product.factory';
import { aStore } from '@tests/support/factories/store.factory';
import { renderWithStore } from '@tests/support/render';
import { describe, expect, it, vi } from 'vitest';
import CollectionView from '@/views/CollectionView.vue';

describe('CollectionView', () => {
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
});
