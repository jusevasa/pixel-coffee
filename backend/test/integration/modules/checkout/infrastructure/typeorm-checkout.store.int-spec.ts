import { buildProduct } from '@test/support/product.factory';
import {
  describeStoreContract,
  NOW,
  readStock,
  StoreHandle,
  seedTransaction,
} from '@test/support/store-contract';
import { appDataSource, ownerTestDataSource, resetTestDb } from '@test/support/test-db';
import { DataSource } from 'typeorm';
import { ProductRecord } from '@/modules/catalog/domain/product';
import { ProductOrmEntity } from '@/modules/catalog/infrastructure/product.orm-entity';
import {
  AssignedCopyOrmEntity,
  CustomerOrmEntity,
  DeliveryOrmEntity,
  TransactionOrmEntity,
} from '@/modules/checkout/infrastructure/orm-entities';
import { TypeOrmCheckoutStore } from '@/modules/checkout/infrastructure/typeorm-checkout.store';
import { ok } from '@/shared/result';

const ENTITIES = [
  ProductOrmEntity,
  CustomerOrmEntity,
  TransactionOrmEntity,
  DeliveryOrmEntity,
  AssignedCopyOrmEntity,
];

async function makeIntStore(products: ProductRecord[]): Promise<StoreHandle> {
  await resetTestDb();
  const owner = await ownerTestDataSource();
  for (const p of products) {
    await owner.query(
      `INSERT INTO products
         (id, slug, name, description, image_path, price_in_cents, edition_size, stock, next_copy_number)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        p.id,
        p.slug,
        p.name,
        p.description,
        p.imagePath,
        p.priceInCents,
        p.editionSize,
        p.stock,
        p.nextCopyNumber,
      ],
    );
  }
  await owner.destroy();
  const ds: DataSource = await appDataSource(ENTITIES);
  return { store: new TypeOrmCheckoutStore(ds), close: () => ds.destroy() };
}

describeStoreContract('TypeOrmCheckoutStore', makeIntStore);

describe('TypeOrmCheckoutStore concurrency', () => {
  let handle: StoreHandle;
  let product: ProductRecord;

  beforeEach(async () => {
    product = buildProduct({ stock: 1 });
    handle = await makeIntStore([product]);
  });

  afterEach(async () => {
    await handle.close();
  });

  it('two concurrent reservations for the last copy: exactly one wins', async () => {
    const reserve = () =>
      handle.store.inTransaction(async (tx) => ok(await tx.reserveStock(product.id, 1)));
    const results = await Promise.all([reserve(), reserve()]);
    const values = results.map((r) => r.ok && r.value).sort();
    expect(values).toEqual([false, true]);
    expect(await readStock(handle.store, product.id)).toBe(0);
  });

  it('two concurrent finalizations apply once', async () => {
    const created = await seedTransaction(handle.store, product.id);
    const finalize = () =>
      handle.store.inTransaction(async (tx) =>
        ok(await tx.updateTransaction(created.id, ['PENDING'], { status: 'APPROVED' }, NOW)),
      );
    const results = await Promise.all([finalize(), finalize()]);
    const applied = results.filter((r) => r.ok && r.value !== null);
    const skipped = results.filter((r) => r.ok && r.value === null);
    expect(applied).toHaveLength(1);
    expect(skipped).toHaveLength(1);
  });

  it('lockTransaction makes a second locker wait until the first commits', async () => {
    const created = await seedTransaction(handle.store, product.id);
    const events: string[] = [];
    let release!: () => void;
    const aHoldsLock = new Promise<void>((resolve) => {
      release = resolve;
    });
    let aLocked!: () => void;
    const aHasLocked = new Promise<void>((resolve) => {
      aLocked = resolve;
    });

    const a = handle.store.inTransaction(async (tx) => {
      await tx.lockTransaction(created.id);
      await tx.updateTransaction(created.id, ['PENDING'], { status: 'APPROVED' }, NOW);
      events.push('a-locked');
      aLocked();
      await aHoldsLock;
      events.push('a-committing');
      return ok(undefined);
    });

    await aHasLocked;
    const b = handle.store
      .inTransaction(async (tx) => {
        const seen = await tx.lockTransaction(created.id);
        events.push('b-locked');
        return ok(seen?.status);
      })
      .then((r) => {
        events.push('b-done');
        return r;
      });

    const monitor = await appDataSource();
    try {
      await waitUntilBlockedOnLock(monitor);
      expect(events).toEqual(['a-locked']);
    } finally {
      release();
      await monitor.destroy();
    }
    await a;
    const seenByB = await b;
    expect(events).toEqual(['a-locked', 'a-committing', 'b-locked', 'b-done']);
    expect(seenByB).toEqual(ok('APPROVED'));
  });
});

async function waitUntilBlockedOnLock(monitor: DataSource): Promise<void> {
  const deadline = Date.now() + 5000;
  while (Date.now() < deadline) {
    const rows: { blocked: string }[] = await monitor.query(
      `SELECT count(*) AS blocked FROM pg_stat_activity
       WHERE datname = current_database() AND wait_event_type = 'Lock'
         AND cardinality(pg_blocking_pids(pid)) > 0`,
    );
    if (Number(rows[0].blocked) > 0) return;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  throw new Error('second locker never blocked on the row lock');
}
