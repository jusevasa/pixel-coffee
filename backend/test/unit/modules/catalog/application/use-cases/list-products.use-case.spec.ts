import { buildProduct } from '@test/support/product.factory';
import { ProductRepository } from '@/modules/catalog/application/ports/out/product-repository.port';
import { ListProductsUseCase } from '@/modules/catalog/application/use-cases/list-products.use-case';
import { ProductRecord } from '@/modules/catalog/domain/product';

function fakeRepository(records: ProductRecord[]): ProductRepository {
  return {
    findAll: () => Promise.resolve(records),
    findBySlug: (slug) => Promise.resolve(records.find((r) => r.slug === slug) ?? null),
    findById: (id) => Promise.resolve(records.find((r) => r.id === id) ?? null),
    findByIds: (ids) => Promise.resolve(records.filter((r) => ids.includes(r.id))),
  };
}

describe('ListProductsUseCase', () => {
  it('lists products in the order the repository returns them', async () => {
    const records = [
      buildProduct({ slug: 'tinto-espacial' }),
      buildProduct({ slug: 'moka-cohete' }),
    ];
    const result = await new ListProductsUseCase(fakeRepository(records)).execute();
    expect(result.ok && result.value.map((p) => p.slug)).toEqual(['tinto-espacial', 'moka-cohete']);
  });
});
