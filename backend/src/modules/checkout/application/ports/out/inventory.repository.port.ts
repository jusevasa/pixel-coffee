import { ProductRecord } from '@/modules/catalog/domain/product';

export interface InventoryRepository {
  lockProduct(productId: string): Promise<ProductRecord | null>;
  reserveStock(productId: string, quantity: number): Promise<boolean>;
  releaseStock(productId: string, quantity: number): Promise<void>;
  advanceNextCopyNumber(productId: string, quantity: number): Promise<void>;
  insertAssignedCopies(
    transactionId: string,
    productId: string,
    copyNumbers: readonly number[],
  ): Promise<void>;
}

export const INVENTORY_REPOSITORY = Symbol('INVENTORY_REPOSITORY');
