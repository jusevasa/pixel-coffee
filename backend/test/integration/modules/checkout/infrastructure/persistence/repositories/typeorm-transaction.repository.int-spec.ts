import { CheckoutHandle } from '@test/support/checkout-contract/checkout-handle';
import { NOW, seedTransaction } from '@test/support/checkout-contract/checkout-seed';
import { makeTypeOrmCheckout } from '@test/support/checkout-contract/make-typeorm-checkout';
import { describeTransactionRepositoryContract } from '@test/support/checkout-contract/transaction-repository.contract';
import { buildProduct } from '@test/support/product.factory';
import { appDataSource } from '@test/support/test-db';
import { DataSource } from 'typeorm';
import { ProductRecord } from '@/modules/catalog/domain/interfaces/product.interface';
import { TransactionStatus } from '@/shared/enums/transaction-status.enum';
import { ok } from '@/shared/utils/result';

describeTransactionRepositoryContract('TypeOrmTransactionRepository', makeTypeOrmCheckout);

describe('TypeOrmTransactionRepository concurrency', () => {
  let handle: CheckoutHandle;
  let product: ProductRecord;

  beforeEach(async () => {
    product = buildProduct({ stock: 1 });
    handle = await makeTypeOrmCheckout([product]);
  });

  afterEach(async () => {
    await handle.close();
  });

  it('two concurrent finalizations apply once', async () => {
    const created = await seedTransaction(handle.unitOfWork, product.id);
    const finalize = () =>
      handle.unitOfWork.run(async (repos) =>
        ok(
          await repos.transactions.update(
            created.id,
            [TransactionStatus.Pending],
            { status: TransactionStatus.Approved },
            NOW,
          ),
        ),
      );
    const results = await Promise.all([finalize(), finalize()]);
    const applied = results.filter((r) => r.ok && r.value !== null);
    const skipped = results.filter((r) => r.ok && r.value === null);
    expect(applied).toHaveLength(1);
    expect(skipped).toHaveLength(1);
  });

  it('lock makes a second locker wait until the first commits', async () => {
    const created = await seedTransaction(handle.unitOfWork, product.id);
    const events: string[] = [];
    let release!: () => void;
    const aHoldsLock = new Promise<void>((resolve) => {
      release = resolve;
    });
    let aLocked!: () => void;
    const aHasLocked = new Promise<void>((resolve) => {
      aLocked = resolve;
    });

    const a = handle.unitOfWork.run(async (repos) => {
      await repos.transactions.lock(created.id);
      await repos.transactions.update(
        created.id,
        [TransactionStatus.Pending],
        { status: TransactionStatus.Approved },
        NOW,
      );
      events.push('a-locked');
      aLocked();
      await aHoldsLock;
      events.push('a-committing');
      return ok(undefined);
    });

    await aHasLocked;
    const b = handle.unitOfWork
      .run(async (repos) => {
        const seen = await repos.transactions.lock(created.id);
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
