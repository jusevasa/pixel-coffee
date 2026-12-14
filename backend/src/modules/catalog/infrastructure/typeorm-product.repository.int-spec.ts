import { DataSource } from 'typeorm';
import { ownerTestDataSource, resetTestDb } from '../../../../test/support/test-db';
import { seedProducts } from '../../../database/seed';
import { ProductOrmEntity } from './product.orm-entity';
import { TypeOrmProductRepository } from './typeorm-product.repository';

describe('TypeOrmProductRepository', () => {
  let ds: DataSource;
  let repository: TypeOrmProductRepository;

  beforeAll(async () => {
    await resetTestDb();
    const owner = await ownerTestDataSource();
    await seedProducts(owner);
    await owner.destroy();
    ds = await appDataSourceWithEntities();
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
    const byId = await repository.findById(bySlug!.id);
    expect(byId?.slug).toBe('tinto-espacial');
  });

  it('returns null when nothing matches', async () => {
    expect(await repository.findBySlug('nope')).toBeNull();
    expect(await repository.findById('00000000-0000-0000-0000-000000000000')).toBeNull();
  });
});

async function appDataSourceWithEntities(): Promise<DataSource> {
  const source = new DataSource({
    type: 'postgres',
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    username: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    entities: [ProductOrmEntity],
  });
  await source.initialize();
  return source;
}
