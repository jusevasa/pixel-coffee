import { ProductRecord } from '@/modules/catalog/domain/interfaces/product.interface';
import { InventoryRepository } from '@/modules/checkout/application/ports/out/repositories/inventory.repository.port';
import { InMemoryCheckoutDb } from './in-memory-checkout-db';

export class FakeInventoryRepository implements InventoryRepository {
  constructor(private readonly db: InMemoryCheckoutDb) {}

  lockProducts(productIds: readonly string[]): Promise<ProductRecord[]> {
    const locked = [...this.db.products.values()]
      .filter((product) => productIds.includes(product.id))
      .sort((a, b) => a.id.localeCompare(b.id))
      .map((product) => ({ ...product }));
    return Promise.resolve(locked);
  }

  reserveStock(productId: string, quantity: number): Promise<boolean> {
    const product = this.db.products.get(productId);
    if (!product || product.stock < quantity) return Promise.resolve(false);
    product.stock -= quantity;
    return Promise.resolve(true);
  }

  releaseStock(productId: string, quantity: number): Promise<void> {
    const product = this.db.products.get(productId);
    if (product) product.stock += quantity;
    return Promise.resolve();
  }

  advanceNextCopyNumber(productId: string, quantity: number): Promise<void> {
    const product = this.db.products.get(productId);
    if (product) product.nextCopyNumber += quantity;
    return Promise.resolve();
  }

  insertAssignedCopies(
    transactionItemId: string,
    _productId: string,
    copyNumbers: readonly number[],
  ): Promise<void> {
    const existing = this.db.copies.get(transactionItemId) ?? [];
    this.db.copies.set(transactionItemId, [...existing, ...copyNumbers]);
    return Promise.resolve();
  }
}
