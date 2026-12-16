import { buildProduct } from '@test/support/product.factory';
import { AppConfig } from '@/config/app-config';
import { ProductAvailability } from '@/modules/catalog/domain/enums/product-availability.enum';
import { ProductMapper } from '@/modules/catalog/presentation/mappers/product.mapper';

describe('ProductMapper', () => {
  it('builds the image url from the media base url and the image path', () => {
    const mapper = new ProductMapper({
      mediaBaseUrl: 'https://cdn.example.com/media/',
    } as AppConfig);
    const dto = mapper.toResponse(buildProduct({ imagePath: '/products/tinto-espacial.v1.webp' }));
    expect(dto.imageUrl).toBe('https://cdn.example.com/media/products/tinto-espacial.v1.webp');
  });

  it('builds the image url when the media base url has no trailing slash', () => {
    const mapper = new ProductMapper({ mediaBaseUrl: '/media' } as AppConfig);
    const dto = mapper.toResponse(buildProduct({ imagePath: 'products/x.v1.webp' }));
    expect(dto.imageUrl).toBe('/media/products/x.v1.webp');
  });

  it('copies id, slug, name, description, price, edition size and stock', () => {
    const record = buildProduct();
    const dto = new ProductMapper({ mediaBaseUrl: '/media' } as AppConfig).toResponse(record);
    expect(dto).toMatchObject({
      id: record.id,
      slug: record.slug,
      name: record.name,
      description: record.description,
      priceInCents: record.priceInCents,
      editionSize: record.editionSize,
      stock: record.stock,
    });
  });

  it('does not expose internal fields', () => {
    const dto = new ProductMapper({ mediaBaseUrl: '/media' } as AppConfig).toResponse(
      buildProduct(),
    );
    expect(dto).not.toHaveProperty('imagePath');
    expect(dto).not.toHaveProperty('nextCopyNumber');
  });

  it('maps q to text and keeps the other filters', () => {
    const mapper = new ProductMapper({ mediaBaseUrl: '/media' } as AppConfig);
    expect(
      mapper.toFilters({
        q: 'tinto',
        availability: ProductAvailability.Low,
        maxPriceInCents: 7000000,
      }),
    ).toStrictEqual({
      text: 'tinto',
      availability: ProductAvailability.Low,
      maxPriceInCents: 7000000,
    });
  });

  it('leaves out the filters that are not present', () => {
    const mapper = new ProductMapper({ mediaBaseUrl: '/media' } as AppConfig);
    expect(mapper.toFilters({})).toStrictEqual({});
  });
});
