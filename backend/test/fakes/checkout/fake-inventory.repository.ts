import { ProductRecord } from '@/modules/catalog/domain/product';
import { InventoryRepository } from '@/modules/checkout/application/ports/out/inventory.repository.port';
import { InMemoryCheckoutDb } from './in-memory-checkout-db';

export class FakeInventoryRepository implements InventoryRepository {
  constructor(private readonly db: InMemoryCheckoutDb) {}

  lockProduct(productId: string): Promise<ProductRecord | null> {
    const product = this.db.products.get(productId);
    return Promise.resolve(product ? { ...product } : null);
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
    transactionId: string,
    _productId: string,
    copyNumbers: readonly number[],
  ): Promise<void> {
    const existing = this.db.copies.get(transactionId) ?? [];
    this.db.copies.set(transactionId, [...existing, ...copyNumbers]);
    return Promise.resolve();
  }
}
