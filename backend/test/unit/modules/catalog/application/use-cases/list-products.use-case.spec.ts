import { buildProduct } from '@test/support/product.factory';
import { ProductRepository } from '@/modules/catalog/application/ports/out/product-repository.port';
import { ListProductsUseCase } from '@/modules/catalog/application/use-cases/list-products.use-case';
import { ProductRecord } from '@/modules/catalog/domain/product';
import { ok } from '@/shared/utils/result';

function fakeRepository(
  records: ProductRecord[],
  findMatching: ProductRepository['findMatching'] = () => Promise.resolve(records),
): ProductRepository {
  return {
    findMatching,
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
    const result = await new ListProductsUseCase(fakeRepository(records)).execute({});
    expect(result.ok && result.value.map((p) => p.slug)).toEqual(['tinto-espacial', 'moka-cohete']);
  });

  it('passes the filters to the repository and returns its records', async () => {
    const records = [buildProduct({ slug: 'tinto-espacial' })];
    const findMatching = jest.fn().mockResolvedValue(records);
    const result = await new ListProductsUseCase(fakeRepository(records, findMatching)).execute({
      text: 'tinto',
    });
    expect(findMatching).toHaveBeenCalledWith({ text: 'tinto' });
    expect(result).toEqual(ok(records));
  });
});
