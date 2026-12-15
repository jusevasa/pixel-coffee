import { buildProduct } from '@test/support/product.factory';
import { ProductRepository } from '@/modules/catalog/application/ports/out/product-repository.port';
import { GetProductUseCase } from '@/modules/catalog/application/use-cases/get-product.use-case';
import { ProductRecord } from '@/modules/catalog/domain/product';

function fakeRepository(records: ProductRecord[]): ProductRepository {
  return {
    findMatching: () => Promise.resolve(records),
    findBySlug: (slug) => Promise.resolve(records.find((r) => r.slug === slug) ?? null),
    findById: (id) => Promise.resolve(records.find((r) => r.id === id) ?? null),
    findByIds: (ids) => Promise.resolve(records.filter((r) => ids.includes(r.id))),
  };
}

describe('GetProductUseCase', () => {
  const records = [
    buildProduct({ id: 'id-tinto-espacial', slug: 'tinto-espacial' }),
    buildProduct({ id: 'id-moka-cohete', slug: 'moka-cohete' }),
  ];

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
