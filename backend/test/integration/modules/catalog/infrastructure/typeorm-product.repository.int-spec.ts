import { appDataSource, ownerTestDataSource, resetTestDb } from '@test/support/test-db';
import { DataSource } from 'typeorm';
import { seedProducts } from '@/database/seed';
import { ProductOrmEntity } from '@/modules/catalog/infrastructure/product.orm-entity';
import { TypeOrmProductRepository } from '@/modules/catalog/infrastructure/typeorm-product.repository';

describe('TypeOrmProductRepository', () => {
  let ds: DataSource;
  let repository: TypeOrmProductRepository;

  beforeAll(async () => {
    await resetTestDb();
    const owner = await ownerTestDataSource();
    await seedProducts(owner);
    await owner.destroy();
    ds = await appDataSource([ProductOrmEntity]);
    repository = new TypeOrmProductRepository(ds.getRepository(ProductOrmEntity));
  });

  afterAll(async () => {
    await ds.destroy();
  });

  it('maps bigint columns to numbers', async () => {
    const [first] = await repository.findAll();
    expect(typeof first.priceInCents).toBe('number');
  });

  it('lists products ordered by price descending then name', async () => {
    const all = await repository.findAll();
    expect(all).toHaveLength(8);
    expect(all.map((p) => p.slug)).toEqual([
      'tinto-espacial',
      'moka-cohete',
      'colibri-cafetero',
      'gato-barista',
      'chiva-cafetera',
      'prensa-submarina',
      'grano-dormilon',
      'grano-vueltiao',
    ]);
  });

  it('finds by slug and by id', async () => {
    const bySlug = await repository.findBySlug('tinto-espacial');
    expect(bySlug).toMatchObject({ stock: 7, imagePath: 'products/tinto-espacial.v1.webp' });
    const byId = await repository.findById(bySlug?.id ?? '');
    expect(byId?.slug).toBe('tinto-espacial');
  });

  it('finds several products by id in id order and skips unknown ids', async () => {
    const [tinto, moka] = await Promise.all([
      repository.findBySlug('tinto-espacial'),
      repository.findBySlug('moka-cohete'),
    ]);
    const ids = [tinto?.id ?? '', moka?.id ?? ''];
    const found = await repository.findByIds([...ids, '00000000-0000-0000-0000-000000000000']);
    expect(found.map((p) => p.id)).toEqual([...ids].sort());
    expect(found.map((p) => p.slug).sort()).toEqual(['moka-cohete', 'tinto-espacial']);
  });

  it('finds nothing for an empty list of ids', async () => {
    expect(await repository.findByIds([])).toEqual([]);
  });

  it('returns null when nothing matches', async () => {
    expect(await repository.findBySlug('nope')).toBeNull();
    expect(await repository.findById('00000000-0000-0000-0000-000000000000')).toBeNull();
  });
});
