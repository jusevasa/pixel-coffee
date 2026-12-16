import { buildProduct } from '@test/support/product.factory';
import { ProductReader } from '@/modules/catalog/application/ports/out/readers/product.reader.port';
import { ListProductsUseCase } from '@/modules/catalog/application/use-cases/list-products.use-case';
import { ProductRecord } from '@/modules/catalog/domain/interfaces/product.interface';
import { ok } from '@/shared/utils/result';

function fakeRepository(
  records: ProductRecord[],
  findMatching: ProductReader['findMatching'] = () => Promise.resolve(records),
): ProductReader {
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
    const result = await new ListProductsUseCase(fakeRepository(records)).execute({ filters: {} });
    expect(result.ok && result.value.map((p) => p.slug)).toEqual(['tinto-espacial', 'moka-cohete']);
  });

  it('passes the filters to the repository and returns its records', async () => {
    const records = [buildProduct({ slug: 'tinto-espacial' })];
    const findMatching = jest.fn().mockResolvedValue(records);
    const result = await new ListProductsUseCase(fakeRepository(records, findMatching)).execute({
      filters: { text: 'tinto' },
    });
    expect(findMatching).toHaveBeenCalledWith({ text: 'tinto' });
    expect(result).toEqual(ok(records));
  });
});
