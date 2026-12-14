import { ProductRecord } from '@/modules/catalog/domain/product';
import {
  CheckoutStore,
  CheckoutTx,
  CustomerInput,
  CustomerRecord,
  DeliveryRecord,
  NewDelivery,
  NewTransaction,
  TransactionDetails,
  TransactionPatch,
  TransactionRecord,
} from '@/modules/checkout/application/checkout-store.port';
import { DeliveryStatus, TransactionStatus } from '@/modules/checkout/domain/transaction-status';
import { AppError } from '@/shared/app-error.types';
import { AppErrors } from '@/shared/app-errors';
import { Result } from '@/shared/result.types';

class DuplicateIdempotencyKey extends Error {}

interface Snapshot {
  products: Map<string, ProductRecord>;
  transactions: Map<string, TransactionRecord>;
  customers: Map<string, CustomerRecord>;
  deliveries: Map<string, DeliveryRecord>;
  copies: Map<string, number[]>;
  referenceCounter: number;
}

function refill<V>(target: Map<string, V>, source: Map<string, V>): void {
  target.clear();
  for (const [key, value] of source) target.set(key, value);
}

export class FakeCheckoutStore implements CheckoutStore {
  products: Map<string, ProductRecord>;
  transactions = new Map<string, TransactionRecord>();
  customers = new Map<string, CustomerRecord>();
  deliveries = new Map<string, DeliveryRecord>();
  copies = new Map<string, number[]>();
  private referenceCounter = 0;
  private customerSeq = 0;
  private lock: Promise<unknown> = Promise.resolve();

  constructor(products: ProductRecord[]) {
    this.products = new Map(products.map((p) => [p.id, { ...p }]));
  }

  inTransaction<T>(
    work: (tx: CheckoutTx) => Promise<Result<T, AppError>>,
  ): Promise<Result<T, AppError>> {
    const run = this.lock.then(() => this.runExclusive(work));
    this.lock = run.catch(() => undefined);
    return run;
  }

  private async runExclusive<T>(
    work: (tx: CheckoutTx) => Promise<Result<T, AppError>>,
  ): Promise<Result<T, AppError>> {
    const snapshot = this.snapshot();
    try {
      const result = await work(this.buildTx());
      if (!result.ok) this.restore(snapshot);
      return result;
    } catch (error) {
      this.restore(snapshot);
      if (error instanceof DuplicateIdempotencyKey) {
        return { ok: false, error: AppErrors.conflict('DUPLICATE_IDEMPOTENCY_KEY') };
      }
      throw error;
    }
  }

  findDetails(transactionId: string): Promise<TransactionDetails | null> {
    const transaction = this.transactions.get(transactionId);
    if (!transaction) return Promise.resolve(null);
    const product = this.products.get(transaction.productId);
    const customer = this.customers.get(transaction.customerId);
    const delivery = [...this.deliveries.values()].find((d) => d.transactionId === transactionId);
    if (!product || !customer || !delivery) return Promise.resolve(null);
    const assigned = [...(this.copies.get(transactionId) ?? [])].sort((a, b) => a - b);
    return Promise.resolve({
      transaction: { ...transaction },
      product: { ...product },
      customer: { ...customer },
      delivery: { ...delivery },
      assignedCopies: assigned,
    });
  }

  findByIdempotencyKey(key: string): Promise<TransactionRecord | null> {
    const found = [...this.transactions.values()].find((t) => t.idempotencyKey === key);
    return Promise.resolve(found ? { ...found } : null);
  }

  findByReference(reference: string): Promise<TransactionRecord | null> {
    const found = [...this.transactions.values()].find((t) => t.reference === reference);
    return Promise.resolve(found ? { ...found } : null);
  }

  listPendingCreatedBefore(cutoff: Date, limit: number): Promise<TransactionRecord[]> {
    const rows = [...this.transactions.values()]
      .filter((t) => t.status === 'PENDING' && t.createdAt.getTime() < cutoff.getTime())
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .slice(0, limit)
      .map((t) => ({ ...t }));
    return Promise.resolve(rows);
  }

  private snapshot(): Snapshot {
    return {
      products: new Map([...this.products].map(([k, v]) => [k, { ...v }])),
      transactions: new Map([...this.transactions].map(([k, v]) => [k, { ...v }])),
      customers: new Map([...this.customers].map(([k, v]) => [k, { ...v }])),
      deliveries: new Map([...this.deliveries].map(([k, v]) => [k, { ...v }])),
      copies: new Map([...this.copies].map(([k, v]) => [k, [...v]])),
      referenceCounter: this.referenceCounter,
    };
  }

  private restore(snapshot: Snapshot): void {
    refill(this.products, snapshot.products);
    refill(this.transactions, snapshot.transactions);
    refill(this.customers, snapshot.customers);
    refill(this.deliveries, snapshot.deliveries);
    refill(this.copies, snapshot.copies);
    this.referenceCounter = snapshot.referenceCounter;
  }

  private buildTx(): CheckoutTx {
    return {
      lockTransaction: (id) => {
        const found = this.transactions.get(id);
        return Promise.resolve(found ? { ...found } : null);
      },
      nextReferenceNumber: () => Promise.resolve(++this.referenceCounter),
      reserveStock: (productId, quantity) => {
        const product = this.products.get(productId);
        if (!product || product.stock < quantity) return Promise.resolve(false);
        product.stock -= quantity;
        return Promise.resolve(true);
      },
      releaseStock: (productId, quantity) => {
        const product = this.products.get(productId);
        if (product) product.stock += quantity;
        return Promise.resolve();
      },
      lockProduct: (productId) => {
        const product = this.products.get(productId);
        return Promise.resolve(product ? { ...product } : null);
      },
      advanceNextCopyNumber: (productId, quantity) => {
        const product = this.products.get(productId);
        if (product) product.nextCopyNumber += quantity;
        return Promise.resolve();
      },
      upsertCustomer: (input) => Promise.resolve(this.upsertCustomer(input)),
      insertTransaction: (t) => {
        this.insertTransaction(t);
        return Promise.resolve();
      },
      insertDelivery: (d) => {
        this.insertDelivery(d);
        return Promise.resolve();
      },
      updateTransaction: (id, from, patch, now) =>
        Promise.resolve(this.updateTransaction(id, from, patch, now)),
      setDeliveryStatus: (transactionId, status, _now, reason) => {
        this.setDeliveryStatus(transactionId, status, reason ?? null);
        return Promise.resolve();
      },
      insertAssignedCopies: (transactionId, _productId, copyNumbers) => {
        const existing = this.copies.get(transactionId) ?? [];
        this.copies.set(transactionId, [...existing, ...copyNumbers]);
        return Promise.resolve();
      },
    };
  }

  private upsertCustomer(input: CustomerInput): CustomerRecord {
    const email = input.email.toLowerCase();
    const existing = [...this.customers.values()].find((c) => c.email.toLowerCase() === email);
    if (existing) {
      existing.fullName = input.fullName;
      existing.phone = input.phone;
      return { ...existing };
    }
    const created: CustomerRecord = {
      id: `customer-${++this.customerSeq}`,
      email: input.email,
      fullName: input.fullName,
      phone: input.phone,
    };
    this.customers.set(created.id, created);
    return { ...created };
  }

  private insertTransaction(t: NewTransaction): void {
    const duplicate = [...this.transactions.values()].some(
      (x) => x.idempotencyKey === t.idempotencyKey,
    );
    if (duplicate) throw new DuplicateIdempotencyKey();
    const { createdAt, ...rest } = t;
    this.transactions.set(t.id, {
      ...rest,
      status: 'PENDING',
      statusMessage: null,
      wompiTransactionId: null,
      needsReview: false,
      createdAt,
      updatedAt: createdAt,
      finalizedAt: null,
    });
  }

  private insertDelivery(d: NewDelivery): void {
    this.deliveries.set(d.id, { ...d, status: 'PENDING', cancelReason: null });
  }

  private updateTransaction(
    id: string,
    from: readonly TransactionStatus[],
    patch: TransactionPatch,
    now: Date,
  ): TransactionRecord | null {
    const current = this.transactions.get(id);
    if (!current || !from.includes(current.status)) return null;
    const defined = Object.fromEntries(
      Object.entries(patch).filter(([, value]) => value !== undefined),
    );
    const updated: TransactionRecord = { ...current, ...defined, updatedAt: now };
    this.transactions.set(id, updated);
    return { ...updated };
  }

  private setDeliveryStatus(
    transactionId: string,
    status: DeliveryStatus,
    reason: string | null,
  ): void {
    const delivery = [...this.deliveries.values()].find((d) => d.transactionId === transactionId);
    if (!delivery) return;
    delivery.status = status;
    delivery.cancelReason = reason;
  }
}
