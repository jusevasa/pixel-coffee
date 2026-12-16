import { ProductRecord } from '@/modules/catalog/domain/interfaces/product.interface';
import { CustomerRecord } from '@/modules/checkout/domain/interfaces/customer.interface';
import { DeliveryRecord } from '@/modules/checkout/domain/interfaces/delivery.interface';
import { TransactionRecord } from '@/modules/checkout/domain/interfaces/transaction.interface';
import { TransactionItemRecord } from '@/modules/checkout/domain/interfaces/transaction-item.interface';

type CheckoutDbSnapshot = {
  products: Map<string, ProductRecord>;
  transactions: Map<string, TransactionRecord>;
  items: Map<string, TransactionItemRecord>;
  customers: Map<string, CustomerRecord>;
  deliveries: Map<string, DeliveryRecord>;
  copies: Map<string, number[]>;
  referenceCounter: number;
};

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
  readonly items = new Map<string, TransactionItemRecord>();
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

  snapshot(): CheckoutDbSnapshot {
    return {
      products: copyEach(this.products, (p) => ({ ...p })),
      transactions: copyEach(this.transactions, (t) => ({ ...t })),
      items: copyEach(this.items, (item) => ({ ...item })),
      customers: copyEach(this.customers, (c) => ({ ...c })),
      deliveries: copyEach(this.deliveries, (d) => ({ ...d })),
      copies: copyEach(this.copies, (numbers) => [...numbers]),
      referenceCounter: this.referenceCounter,
    };
  }

  restore(snapshot: CheckoutDbSnapshot): void {
    refill(this.products, snapshot.products);
    refill(this.transactions, snapshot.transactions);
    refill(this.items, snapshot.items);
    refill(this.customers, snapshot.customers);
    refill(this.deliveries, snapshot.deliveries);
    refill(this.copies, snapshot.copies);
    this.referenceCounter = snapshot.referenceCounter;
  }
}
