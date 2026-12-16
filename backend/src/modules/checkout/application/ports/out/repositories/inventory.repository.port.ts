import { ProductRecord } from '@/modules/catalog/domain/interfaces/product.interface';

export abstract class InventoryRepository {
  abstract lockProducts(productIds: readonly string[]): Promise<ProductRecord[]>;
  abstract reserveStock(productId: string, quantity: number): Promise<boolean>;
  abstract releaseStock(productId: string, quantity: number): Promise<void>;
  abstract advanceNextCopyNumber(productId: string, quantity: number): Promise<void>;
  abstract insertAssignedCopies(
    transactionItemId: string,
    productId: string,
    copyNumbers: readonly number[],
  ): Promise<void>;
}
