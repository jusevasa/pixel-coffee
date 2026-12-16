import { appDataSource, ownerTestDataSource, resetTestDb } from '@test/support/test-db';
import { DataSource } from 'typeorm';
import { seedProducts } from '@/database/seed';
import { ProductAvailability } from '@/modules/catalog/domain/enums/product-availability.enum';
import { ProductFilters } from '@/modules/catalog/domain/interfaces/product-filters.interface';
import { ProductEntity } from '@/modules/catalog/infrastructure/entities/product.entity';
import { TypeOrmProductReader } from '@/modules/catalog/infrastructure/readers/typeorm/typeorm-product.reader';

describe('TypeOrmProductReader', () => {
  let ds: DataSource;
  let repository: TypeOrmProductReader;

  beforeAll(async () => {
    await resetTestDb();
    const owner = await ownerTestDataSource();
    await seedProducts(owner);
    await owner.destroy();
    ds = await appDataSource([ProductEntity]);
    repository = new TypeOrmProductReader(ds.getRepository(ProductEntity));
  });

  afterAll(async () => {
    await ds.destroy();
  });

  it('maps bigint columns to numbers', async () => {
    const [first] = await repository.findMatching({});
    expect(typeof first.priceInCents).toBe('number');
  });

  it.each([
    [
      {},
      [
        'tinto-espacial',
        'geisha-de-gala',
        'moka-cohete',
        'sifon-alquimista',
        'castillo-cafetero',
        'greca-locomotora',
        'abuelo-tipica',
        'aeropress-forzuda',
        'borbon-rosado',
        'chemex-de-corbatin',
        'cold-brew-polar',
        'colibri-cafetero',
        'gato-barista',
        'grano-frances',
        'cafeto-colombia',
        'caturra-chiquito',
        'chiva-cafetera',
        'grano-buho',
        'olla-de-tinto',
        'prensa-submarina',
        'tabi-gigante',
        'v60-lluvioso',
        'grano-asoleado',
        'grano-biche',
        'grano-canela',
        'grano-dormilon',
        'grano-equilibrista',
        'grano-vueltiao',
      ],
    ],
    [{ text: 'colibri' }, ['colibri-cafetero']],
    [
      { text: 'GRANO' },
      [
        'grano-frances',
        'grano-buho',
        'grano-asoleado',
        'grano-biche',
        'grano-canela',
        'grano-dormilon',
        'grano-equilibrista',
        'grano-vueltiao',
      ],
    ],
    [{ text: 'dormilón' }, ['grano-dormilon']],
    [{ text: 'grano dormilon' }, ['grano-dormilon']],
    [
      { availability: ProductAvailability.Available },
      [
        'tinto-espacial',
        'geisha-de-gala',
        'moka-cohete',
        'sifon-alquimista',
        'castillo-cafetero',
        'greca-locomotora',
        'abuelo-tipica',
        'aeropress-forzuda',
        'borbon-rosado',
        'chemex-de-corbatin',
        'cold-brew-polar',
        'colibri-cafetero',
        'gato-barista',
        'grano-frances',
        'cafeto-colombia',
        'caturra-chiquito',
        'chiva-cafetera',
        'grano-buho',
        'olla-de-tinto',
        'prensa-submarina',
        'tabi-gigante',
        'v60-lluvioso',
        'grano-asoleado',
        'grano-biche',
        'grano-canela',
        'grano-equilibrista',
        'grano-vueltiao',
      ],
    ],
    [{ availability: ProductAvailability.Low }, ['grano-vueltiao']],
    [
      { maxPriceInCents: 7000000 },
      [
        'cafeto-colombia',
        'caturra-chiquito',
        'chiva-cafetera',
        'grano-buho',
        'olla-de-tinto',
        'prensa-submarina',
        'tabi-gigante',
        'v60-lluvioso',
        'grano-asoleado',
        'grano-biche',
        'grano-canela',
        'grano-dormilon',
        'grano-equilibrista',
        'grano-vueltiao',
      ],
    ],
    [
      { text: 'grano', availability: ProductAvailability.Available, maxPriceInCents: 7000000 },
      [
        'grano-buho',
        'grano-asoleado',
        'grano-biche',
        'grano-canela',
        'grano-equilibrista',
        'grano-vueltiao',
      ],
    ],
    [{ text: '%' }, []],
    [{ text: '_' }, []],
    [{ text: '\\' }, []],
    [{ text: "o'" }, []],
    [{ text: '％' }, []],
    [{ text: '＿' }, []],
  ] satisfies [ProductFilters, string[]][])(
    'findMatching(%j) returns %j',
    async (filters, slugs) => {
      expect((await repository.findMatching(filters)).map((p) => p.slug)).toEqual(slugs);
    },
  );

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
