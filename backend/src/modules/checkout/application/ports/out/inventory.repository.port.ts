import { ProductRecord } from '@/modules/catalog/domain/interfaces/product.interface';

export interface InventoryRepository {
  lockProducts(productIds: readonly string[]): Promise<ProductRecord[]>;
  reserveStock(productId: string, quantity: number): Promise<boolean>;
  releaseStock(productId: string, quantity: number): Promise<void>;
  advanceNextCopyNumber(productId: string, quantity: number): Promise<void>;
  insertAssignedCopies(
    transactionItemId: string,
    productId: string,
    copyNumbers: readonly number[],
  ): Promise<void>;
}

export const INVENTORY_REPOSITORY = Symbol('INVENTORY_REPOSITORY');
