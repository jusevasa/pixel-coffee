import { GetProductUseCase } from '@/modules/catalog/application/get-product.use-case';
import { ListProductsUseCase } from '@/modules/catalog/application/list-products.use-case';
import { ProductRepository } from '@/modules/catalog/application/product-repository.port';
import { ProductRecord } from '@/modules/catalog/domain/product';
import { toProductView } from '@/modules/catalog/interface/product.presenter';

function record(slug: string, priceInCents: number): ProductRecord {
  return {
    id: `id-${slug}`,
    slug,
    name: slug,
    description: 'd',
    imagePath: `products/${slug}.v1.webp`,
    priceInCents,
    editionSize: 10,
    stock: 3,
    nextCopyNumber: 8,
  };
}

function fakeRepository(records: ProductRecord[]): ProductRepository {
  return {
    findAll: () => Promise.resolve(records),
    findBySlug: (slug) => Promise.resolve(records.find((r) => r.slug === slug) ?? null),
    findById: (id) => Promise.resolve(records.find((r) => r.id === id) ?? null),
  };
}

describe('catalog use cases', () => {
  const records = [record('tinto-espacial', 9000000), record('moka-cohete', 8500000)];

  it('lists products in the order the repository returns them', async () => {
    const result = await new ListProductsUseCase(fakeRepository(records)).execute();
    expect(result.ok && result.value.map((p) => p.slug)).toEqual(['tinto-espacial', 'moka-cohete']);
  });

  it('returns the product for a known slug', async () => {
    const result = await new GetProductUseCase(fakeRepository(records)).execute('moka-cohete');
    expect(result.ok && result.value.id).toBe('id-moka-cohete');
  });

  it('returns NotFound for an unknown slug', async () => {
    const result = await new GetProductUseCase(fakeRepository(records)).execute('nope');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toMatchObject({ kind: 'NotFound', entity: 'Product' });
    }
  });
});

describe('toProductView', () => {
  it('builds imageUrl without double slashes', () => {
    const view = toProductView(record('x', 100), '/media/');
    expect(view.imageUrl).toBe('/media/products/x.v1.webp');
  });

  it('builds imageUrl when the base has no trailing slash', () => {
    expect(toProductView(record('x', 100), '/media').imageUrl).toBe('/media/products/x.v1.webp');
  });

  it('does not expose internal fields', () => {
    const view = toProductView(record('x', 100), '/media');
    expect(view).not.toHaveProperty('imagePath');
    expect(view).not.toHaveProperty('nextCopyNumber');
    expect(view).toMatchObject({ id: 'id-x', slug: 'x', priceInCents: 100, stock: 3 });
  });
});
