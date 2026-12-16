import { fakeApi } from '@tests/support/factories/api.fake';
import { aProduct } from '@tests/support/factories/product.factory';
import { aStore } from '@tests/support/factories/store.factory';
import { renderWithStore } from '@tests/support/render';
import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import QuantityStepper from '@/components/catalog/QuantityStepper.vue';
import EmptyResults from '@/components/home/EmptyResults.vue';
import AppHeader from '@/components/layout/AppHeader.vue';
import { setI18nLocale } from '@/i18n';
import CollectionView from '@/views/CollectionView.vue';
import NotFoundView from '@/views/NotFoundView.vue';
import ProductView from '@/views/ProductView.vue';

function englishStore(products = [aProduct()]) {
  const api = fakeApi({
    listProducts: vi.fn().mockResolvedValue(products),
    getProduct: vi.fn().mockResolvedValue(products[0]),
  });
  return aStore({ api, languages: ['en-US'] }).store;
}

describe('browsing in English', () => {
  it('translates the header search, the ticker and the cart button', async () => {
    const { wrapper } = await renderWithStore(AppHeader, { store: englishStore() });
    expect(wrapper.text()).toContain('Numbered copies');
    expect(wrapper.find('[aria-label="Search works"]').exists()).toBe(true);
    expect(wrapper.get('[data-testid="cart-button"]').attributes('aria-label')).toBe('Empty cart');
    expect(wrapper.find('[aria-label="Pause announcement"]').exists()).toBe(true);
  });

  it('translates the collection: hero, filters, cards and the hidden heading', async () => {
    const store = englishStore([
      aProduct({ stock: 2 }),
      aProduct({ id: 'p2', slug: 'b', stock: 0 }),
    ]);
    const { wrapper } = await renderWithStore(CollectionView, { store, route: '/' });
    expect(wrapper.get('h1').text()).toBe('Coffee in pixels, for your wall');
    expect(wrapper.text()).toContain('View collection');
    expect(wrapper.get('[role="group"]').attributes('aria-label')).toBe('Filters');
    expect(wrapper.text()).toContain('Last copies!');
    expect(wrapper.text()).toContain('Sold out');
    expect(wrapper.text()).toContain('Collection');
  });

  it('translates the product page but keeps the work name and description', async () => {
    const product = aProduct({ name: 'Aurora', description: 'Descripción del backend' });
    const { wrapper } = await renderWithStore(ProductView, {
      store: englishStore([product]),
      route: '/obras/aurora',
    });
    expect(wrapper.get('h1').text()).toBe('Aurora');
    expect(wrapper.text()).toContain('Descripción del backend');
    expect(wrapper.text()).toContain('Printed at 30×30 cm · Numbered edition of 10');
    expect(wrapper.text()).toContain('Add to cart');
    expect(wrapper.get('nav').attributes('aria-label')).toBe('Breadcrumb');
  });

  it('translates the not found page', async () => {
    const { wrapper } = await renderWithStore(NotFoundView, { store: englishStore() });
    expect(wrapper.get('h1').text()).toBe("This page doesn't exist");
    expect(wrapper.text()).toContain('Back to the collection');
  });

  it('translates the quantity stepper and the empty results button', () => {
    setI18nLocale('en');
    const stepper = mount(QuantityStepper, {
      props: { modelValue: 1, max: 3, itemName: 'Aurora' },
    });
    expect(stepper.get('[role="group"]').attributes('aria-label')).toBe('Quantity of Aurora');
    expect(stepper.find('[aria-label="Add one copy of Aurora"]').exists()).toBe(true);
    const empty = mount(EmptyResults, { props: { message: 'x' } });
    expect(empty.text()).toContain('Clear search');
  });
});
