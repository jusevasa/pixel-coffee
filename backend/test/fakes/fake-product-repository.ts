import { ProductRepository } from '../../src/modules/catalog/application/product-repository.port';
import { ProductRecord } from '../../src/modules/catalog/domain/product';
import { FakeCheckoutStore } from './fake-checkout-store';

export class FakeProductRepository implements ProductRepository {
  constructor(private readonly store: FakeCheckoutStore) {}

  findAll(): Promise<ProductRecord[]> {
    return Promise.resolve([...this.store.products.values()].map((p) => ({ ...p })));
  }

  findBySlug(slug: string): Promise<ProductRecord | null> {
    const found = [...this.store.products.values()].find((p) => p.slug === slug);
    return Promise.resolve(found ? { ...found } : null);
  }

  findById(id: string): Promise<ProductRecord | null> {
    const found = this.store.products.get(id);
    return Promise.resolve(found ? { ...found } : null);
  }
}
