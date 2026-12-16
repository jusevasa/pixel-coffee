import { InMemoryCheckoutDb } from '@test/fakes/checkout/in-memory-checkout-db';
import { FakeProductRepository } from '@test/fakes/fake-product-repository';
import { SEED_PRODUCTS } from '@/database/seed-data';
import { QuoteTransactionUseCase } from '@/modules/checkout/application/use-cases/quote-transaction.use-case';
import { AppErrors } from '@/shared/errors/app-errors';
import { err, ok } from '@/shared/utils/result';

describe('QuoteTransactionUseCase', () => {
  const products = SEED_PRODUCTS.map((p) => ({ ...p, id: `id-${p.slug}` }));
  const idOf = (slug: string) => `id-${slug}`;
  let useCase: QuoteTransactionUseCase;

  beforeEach(() => {
    useCase = new QuoteTransactionUseCase(
      new FakeProductRepository(new InMemoryCheckoutDb(products)),
    );
  });

  it('quote for 2 Tinto espacial to BOG', async () => {
    const result = await useCase.execute({
      items: [{ productId: idOf('tinto-espacial'), quantity: 2 }],
      cityCode: 'BOG',
    });
    expect(result.ok && result.value).toMatchObject({
      items: [
        {
          productId: idOf('tinto-espacial'),
          quantity: 2,
          unitPriceInCents: 9000000,
          subtotalInCents: 18000000,
          available: 7,
        },
      ],
      currency: 'COP',
      subtotalInCents: 18000000,
      baseFeeInCents: 300000,
      deliveryFeeInCents: 800000,
      totalInCents: 19100000,
    });
  });

  it('quote for two works returns each quoted item in productId order and charges the fees once', async () => {
    const result = await useCase.execute({
      items: [
        { productId: idOf('tinto-espacial'), quantity: 2 },
        { productId: idOf('moka-cohete'), quantity: 1 },
      ],
      cityCode: 'MDE',
    });
    expect(result).toEqual(
      ok({
        items: [
          {
            productId: idOf('moka-cohete'),
            quantity: 1,
            unitPriceInCents: 8500000,
            subtotalInCents: 8500000,
            available: 12,
          },
          {
            productId: idOf('tinto-espacial'),
            quantity: 2,
            unitPriceInCents: 9000000,
            subtotalInCents: 18000000,
            available: 7,
          },
        ],
        city: { code: 'MDE', name: 'Medellín', deliveryFeeInCents: 1400000 },
        currency: 'COP',
        subtotalInCents: 26500000,
        baseFeeInCents: 300000,
        deliveryFeeInCents: 1400000,
        totalInCents: 28200000,
      }),
    );
  });

  it('quote with two short works answers one OutOfStock that lists both', async () => {
    const result = await useCase.execute({
      items: [
        { productId: idOf('grano-vueltiao'), quantity: 3 },
        { productId: idOf('tinto-espacial'), quantity: 1 },
        { productId: idOf('grano-dormilon'), quantity: 1 },
      ],
      cityCode: 'BOG',
    });
    expect(result).toEqual(
      err(
        AppErrors.outOfStock([
          { productId: idOf('grano-dormilon'), requested: 1, available: 0 },
          { productId: idOf('grano-vueltiao'), requested: 3, available: 2 },
        ]),
      ),
    );
  });

  it('quote rejects an unknown city with a field error', async () => {
    const result = await useCase.execute({
      items: [{ productId: idOf('tinto-espacial'), quantity: 1 }],
      cityCode: 'XXX',
    });
    expect(!result.ok && result.error.kind === 'Validation' && result.error.fields).toHaveProperty(
      'cityCode',
    );
  });

  it('quote reports an invalid list of works under items', async () => {
    const result = await useCase.execute({ items: [], cityCode: 'BOG' });
    expect(!result.ok && result.error.kind === 'Validation' && result.error.fields).toEqual({
      items: 'La compra debe tener de 1 a 10 obras',
    });
  });

  it('quote returns NotFound when one of the works is unknown', async () => {
    const result = await useCase.execute({
      items: [
        { productId: idOf('tinto-espacial'), quantity: 1 },
        { productId: 'nope', quantity: 1 },
      ],
      cityCode: 'BOG',
    });
    expect(result).toEqual(err(AppErrors.notFound('Product')));
  });
});
