import { TransactionRepository } from '@/modules/checkout/application/ports/out/transaction.repository.port';
import { NewTransaction } from '@/modules/checkout/domain/records/new-transaction';
import { TransactionRecord } from '@/modules/checkout/domain/records/transaction.record';
import { TransactionDetails } from '@/modules/checkout/domain/records/transaction-details';
import { TransactionPatch } from '@/modules/checkout/domain/records/transaction-patch';
import { TransactionStatus } from '@/modules/checkout/domain/transaction-status.types';
import { DuplicateIdempotencyKey } from './duplicate-idempotency-key.error';
import { InMemoryCheckoutDb } from './in-memory-checkout-db';

export class FakeTransactionRepository implements TransactionRepository {
  constructor(private readonly db: InMemoryCheckoutDb) {}

  findDetails(id: string): Promise<TransactionDetails | null> {
    const transaction = this.db.transactions.get(id);
    if (!transaction) return Promise.resolve(null);
    const product = this.db.products.get(transaction.productId);
    const customer = this.db.customers.get(transaction.customerId);
    const delivery = [...this.db.deliveries.values()].find((d) => d.transactionId === id);
    if (!product || !customer || !delivery) return Promise.resolve(null);
    const assigned = [...(this.db.copies.get(id) ?? [])].sort((a, b) => a - b);
    return Promise.resolve({
      transaction: { ...transaction },
      product: { ...product },
      customer: { ...customer },
      delivery: { ...delivery },
      assignedCopies: assigned,
    });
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
    const { createdAt, ...rest } = transaction;
    this.db.transactions.set(transaction.id, {
      ...rest,
      status: 'PENDING',
      statusMessage: null,
      gatewayTransactionId: null,
      needsReview: false,
      createdAt,
      updatedAt: createdAt,
      finalizedAt: null,
    });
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
