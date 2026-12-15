import { InMemoryCheckoutDb } from '@test/fakes/checkout/in-memory-checkout-db';
import { FakeProductRepository } from '@test/fakes/fake-product-repository';
import { SEED_PRODUCTS } from '@/database/seed-data';
import { QuoteTransactionUseCase } from '@/modules/checkout/application/use-cases/quote-transaction.use-case';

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
      productId: idOf('tinto-espacial'),
      quantity: 2,
      cityCode: 'BOG',
    });
    expect(result.ok && result.value).toMatchObject({
      items: [
        {
          productId: idOf('tinto-espacial'),
          quantity: 2,
          unitPriceInCents: 9000000,
          subtotalInCents: 18000000,
        },
      ],
      currency: 'COP',
      subtotalInCents: 18000000,
      baseFeeInCents: 300000,
      deliveryFeeInCents: 800000,
      totalInCents: 19100000,
      available: 7,
    });
  });

  it('quote rejects more than available', async () => {
    const result = await useCase.execute({
      productId: idOf('grano-vueltiao'),
      quantity: 3,
      cityCode: 'BOG',
    });
    expect(!result.ok && result.error.kind).toBe('OutOfStock');
  });

  it('quote rejects an unknown city with a field error', async () => {
    const result = await useCase.execute({
      productId: idOf('tinto-espacial'),
      quantity: 1,
      cityCode: 'XXX',
    });
    expect(!result.ok && result.error.kind === 'Validation' && result.error.fields).toHaveProperty(
      'cityCode',
    );
  });

  it('quote returns NotFound for an unknown product', async () => {
    const result = await useCase.execute({ productId: 'nope', quantity: 1, cityCode: 'BOG' });
    expect(!result.ok && result.error).toMatchObject({ kind: 'NotFound', entity: 'Product' });
  });
});
