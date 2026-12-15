import { InMemoryCheckoutDb } from '@test/fakes/checkout/in-memory-checkout-db';
import { ProductRepository } from '@/modules/catalog/application/ports/out/product-repository.port';
import { LOW_STOCK_THRESHOLD } from '@/modules/catalog/domain/catalog.constants';
import { ProductRecord } from '@/modules/catalog/domain/product';
import { ProductFilters } from '@/modules/catalog/domain/product-filters';

function fold(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

export class FakeProductRepository implements ProductRepository {
  constructor(private readonly db: InMemoryCheckoutDb) {}

  findMatching(filters: ProductFilters): Promise<ProductRecord[]> {
    const text = filters.text === undefined ? undefined : fold(filters.text);
    const found = [...this.db.products.values()]
      .filter((p) => text === undefined || fold(p.name).includes(text))
      .filter((p) => filters.availability !== 'available' || p.stock > 0)
      .filter(
        (p) => filters.availability !== 'low' || (p.stock >= 1 && p.stock <= LOW_STOCK_THRESHOLD),
      )
      .filter(
        (p) => filters.maxPriceInCents === undefined || p.priceInCents <= filters.maxPriceInCents,
      )
      .sort((a, b) => b.priceInCents - a.priceInCents || a.name.localeCompare(b.name));
    return Promise.resolve(found.map((p) => ({ ...p })));
  }

  findBySlug(slug: string): Promise<ProductRecord | null> {
    const found = [...this.db.products.values()].find((p) => p.slug === slug);
    return Promise.resolve(found ? { ...found } : null);
  }

  findById(id: string): Promise<ProductRecord | null> {
    const found = this.db.products.get(id);
    return Promise.resolve(found ? { ...found } : null);
  }

  findByIds(ids: readonly string[]): Promise<ProductRecord[]> {
    const found = [...this.db.products.values()]
      .filter((p) => ids.includes(p.id))
      .sort((a, b) => (a.id < b.id ? -1 : 1));
    return Promise.resolve(found.map((p) => ({ ...p })));
  }
}
