import { EntityManager, In } from 'typeorm';
import { ProductRecord } from '@/modules/catalog/domain/interfaces/product.interface';
import { ProductEntity } from '@/modules/catalog/infrastructure/entities/product.entity';
import { toProductRecord } from '@/modules/catalog/infrastructure/mappers/product-record.mapper';
import { InventoryRepository } from '@/modules/checkout/application/ports/out/inventory.repository.port';
import { AssignedCopyOrmEntity } from '@/modules/checkout/infrastructure/persistence/entities/assigned-copy.orm-entity';

export class TypeOrmInventoryRepository implements InventoryRepository {
  constructor(private readonly manager: EntityManager) {}

  async lockProducts(productIds: readonly string[]): Promise<ProductRecord[]> {
    const rows = await this.manager.find(ProductEntity, {
      where: { id: In([...productIds]) },
      order: { id: 'ASC' },
      lock: { mode: 'pessimistic_write' },
    });
    return rows.map(toProductRecord);
  }

  async reserveStock(productId: string, quantity: number): Promise<boolean> {
    const [, affected]: [unknown, number] = await this.manager.query(
      `UPDATE products SET stock = stock - $1 WHERE id = $2 AND stock >= $1`,
      [quantity, productId],
    );
    return affected === 1;
  }

  async releaseStock(productId: string, quantity: number): Promise<void> {
    await this.manager.query(`UPDATE products SET stock = stock + $1 WHERE id = $2`, [
      quantity,
      productId,
    ]);
  }

  async advanceNextCopyNumber(productId: string, quantity: number): Promise<void> {
    await this.manager.query(
      `UPDATE products SET next_copy_number = next_copy_number + $1 WHERE id = $2`,
      [quantity, productId],
    );
  }

  async insertAssignedCopies(
    transactionItemId: string,
    productId: string,
    copyNumbers: readonly number[],
  ): Promise<void> {
    if (copyNumbers.length === 0) return;
    await this.manager.insert(
      AssignedCopyOrmEntity,
      copyNumbers.map((copyNumber) => ({ transactionItemId, productId, copyNumber })),
    );
  }
}
