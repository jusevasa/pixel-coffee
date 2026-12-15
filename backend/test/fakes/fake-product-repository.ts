import { InMemoryCheckoutDb } from '@test/fakes/checkout/in-memory-checkout-db';
import { ProductRepository } from '@/modules/catalog/application/ports/out/product-repository.port';
import { ProductRecord } from '@/modules/catalog/domain/product';

export class FakeProductRepository implements ProductRepository {
  constructor(private readonly db: InMemoryCheckoutDb) {}

  findAll(): Promise<ProductRecord[]> {
    return Promise.resolve([...this.db.products.values()].map((p) => ({ ...p })));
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
