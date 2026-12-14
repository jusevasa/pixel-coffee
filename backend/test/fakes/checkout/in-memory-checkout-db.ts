import { ProductRecord } from '@/modules/catalog/domain/product';
import { CustomerRecord } from '@/modules/checkout/domain/records/customer.record';
import { DeliveryRecord } from '@/modules/checkout/domain/records/delivery.record';
import { TransactionRecord } from '@/modules/checkout/domain/records/transaction.record';

function refill<V>(target: Map<string, V>, source: Map<string, V>): void {
  target.clear();
  for (const [key, value] of source) target.set(key, value);
}

function copyEach<V>(source: Map<string, V>, copy: (value: V) => V): Map<string, V> {
  return new Map([...source].map(([key, value]) => [key, copy(value)]));
}

export class InMemoryCheckoutDb {
  readonly products: Map<string, ProductRecord>;
  readonly transactions = new Map<string, TransactionRecord>();
  readonly customers = new Map<string, CustomerRecord>();
  readonly deliveries = new Map<string, DeliveryRecord>();
  readonly copies = new Map<string, number[]>();
  referenceCounter = 0;
  customerSeq = 0;
  private queue: Promise<unknown> = Promise.resolve();

  constructor(products: ProductRecord[] = []) {
    this.products = new Map(products.map((p) => [p.id, { ...p }]));
  }

  exclusive<T>(task: () => Promise<T>): Promise<T> {
    const next = this.queue.then(task);
    this.queue = next.catch(() => undefined);
    return next;
  }

  snapshot(): InMemoryCheckoutDb {
    const copy = new InMemoryCheckoutDb();
    refill(
      copy.products,
      copyEach(this.products, (p) => ({ ...p })),
    );
    refill(
      copy.transactions,
      copyEach(this.transactions, (t) => ({ ...t })),
    );
    refill(
      copy.customers,
      copyEach(this.customers, (c) => ({ ...c })),
    );
    refill(
      copy.deliveries,
      copyEach(this.deliveries, (d) => ({ ...d })),
    );
    refill(
      copy.copies,
      copyEach(this.copies, (numbers) => [...numbers]),
    );
    copy.referenceCounter = this.referenceCounter;
    return copy;
  }

  restore(snapshot: InMemoryCheckoutDb): void {
    refill(this.products, snapshot.products);
    refill(this.transactions, snapshot.transactions);
    refill(this.customers, snapshot.customers);
    refill(this.deliveries, snapshot.deliveries);
    refill(this.copies, snapshot.copies);
    this.referenceCounter = snapshot.referenceCounter;
  }
}
