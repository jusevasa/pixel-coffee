import { TransactionRepository } from '@/modules/checkout/application/ports/out/repositories/transaction.repository.port';
import { NewTransaction } from '@/modules/checkout/domain/interfaces/new-transaction.interface';
import { TransactionRecord } from '@/modules/checkout/domain/interfaces/transaction.interface';
import { TransactionDetails } from '@/modules/checkout/domain/interfaces/transaction-details.interface';
import { TransactionItemRecord } from '@/modules/checkout/domain/interfaces/transaction-item.interface';
import { TransactionItemDetails } from '@/modules/checkout/domain/interfaces/transaction-item-details.interface';
import { TransactionPatch } from '@/modules/checkout/domain/interfaces/transaction-patch.interface';
import { TransactionStatus } from '@/shared/enums/transaction-status.enum';
import { DuplicateIdempotencyKey } from './duplicate-idempotency-key.error';
import { InMemoryCheckoutDb } from './in-memory-checkout-db';

export class FakeTransactionRepository implements TransactionRepository {
  constructor(private readonly db: InMemoryCheckoutDb) {}

  findDetails(id: string): Promise<TransactionDetails | null> {
    const transaction = this.db.transactions.get(id);
    if (!transaction) return Promise.resolve(null);
    const customer = this.db.customers.get(transaction.customerId);
    const delivery = [...this.db.deliveries.values()].find((d) => d.transactionId === id);
    if (!customer || !delivery) return Promise.resolve(null);
    return Promise.resolve({
      transaction: { ...transaction },
      customer: { ...customer },
      delivery: { ...delivery },
      items: this.itemDetails(id),
    });
  }

  findItems(transactionId: string): Promise<TransactionItemRecord[]> {
    return Promise.resolve(
      this.itemsOf(transactionId).sort((a, b) => a.productId.localeCompare(b.productId)),
    );
  }

  private itemsOf(transactionId: string): TransactionItemRecord[] {
    return [...this.db.items.values()]
      .filter((item) => item.transactionId === transactionId)
      .map((item) => ({ ...item }));
  }

  private itemDetails(transactionId: string): TransactionItemDetails[] {
    const items = this.itemsOf(transactionId);
    return [...this.db.products.values()]
      .filter((product) => items.some((item) => item.productId === product.id))
      .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id))
      .flatMap((product) =>
        items
          .filter((item) => item.productId === product.id)
          .map((item) => ({
            item,
            product: { ...product },
            assignedCopies: [...(this.db.copies.get(item.id) ?? [])].sort((a, b) => a - b),
          })),
      );
  }

  findByIdempotencyKey(key: string): Promise<TransactionRecord | null> {
    const found = [...this.db.transactions.values()].find((t) => t.idempotencyKey === key);
    return Promise.resolve(found ? { ...found } : null);
  }

  findByReference(reference: string): Promise<TransactionRecord | null> {
    const found = [...this.db.transactions.values()].find((t) => t.reference === reference);
    return Promise.resolve(found ? { ...found } : null);
  }

  listPendingCreatedBefore(cutoff: Date, limit: number): Promise<TransactionRecord[]> {
    const rows = [...this.db.transactions.values()]
      .filter((t) => t.status === 'PENDING' && t.createdAt.getTime() < cutoff.getTime())
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .slice(0, limit)
      .map((t) => ({ ...t }));
    return Promise.resolve(rows);
  }

  lock(id: string): Promise<TransactionRecord | null> {
    const found = this.db.transactions.get(id);
    return Promise.resolve(found ? { ...found } : null);
  }

  nextReferenceNumber(): Promise<number> {
    this.db.referenceCounter += 1;
    return Promise.resolve(this.db.referenceCounter);
  }

  insert(transaction: NewTransaction): Promise<void> {
    const duplicate = [...this.db.transactions.values()].some(
      (t) => t.idempotencyKey === transaction.idempotencyKey,
    );
    if (duplicate) return Promise.reject(new DuplicateIdempotencyKey());
    const { createdAt, items, ...rest } = transaction;
    this.db.transactions.set(transaction.id, {
      ...rest,
      status: TransactionStatus.Pending,
      statusMessage: null,
      gatewayTransactionId: null,
      needsReview: false,
      createdAt,
      updatedAt: createdAt,
      finalizedAt: null,
    });
    for (const item of items) {
      this.db.items.set(item.id, { ...item, transactionId: transaction.id });
    }
    return Promise.resolve();
  }

  update(
    id: string,
    from: readonly TransactionStatus[],
    patch: TransactionPatch,
    now: Date,
  ): Promise<TransactionRecord | null> {
    const current = this.db.transactions.get(id);
    if (!current || !from.includes(current.status)) return Promise.resolve(null);
    const defined = Object.fromEntries(
      Object.entries(patch).filter(([, value]) => value !== undefined),
    );
    const updated: TransactionRecord = { ...current, ...defined, updatedAt: now };
    this.db.transactions.set(id, updated);
    return Promise.resolve({ ...updated });
  }
}
