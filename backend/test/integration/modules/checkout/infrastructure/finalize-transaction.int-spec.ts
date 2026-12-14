import { FixedClock } from '@test/fakes/fixed-clock';
import { readStock, seedTransaction } from '@test/support/checkout-contract/checkout-seed';
import { CHECKOUT_ENTITIES } from '@test/support/checkout-contract/make-typeorm-checkout';
import { buildProduct } from '@test/support/product.factory';
import { appDataSource, ownerTestDataSource, resetTestDb } from '@test/support/test-db';
import { DataSource } from 'typeorm';
import { ProductRecord } from '@/modules/catalog/domain/product';
import {
  FinalizeTransactionUseCase,
  Outcome,
} from '@/modules/checkout/application/finalize-transaction.use-case';
import { TypeOrmTransactionRepository } from '@/modules/checkout/infrastructure/persistence/repositories/typeorm-transaction.repository';
import { TypeOrmUnitOfWork } from '@/modules/checkout/infrastructure/persistence/typeorm-unit-of-work';

const APPROVED: Outcome = {
  kind: 'gateway',
  result: { id: 'wompi-late', reference: 'PXL-1', status: 'APPROVED', statusMessage: 'Aprobada' },
};

interface TransactionRow {
  status: string;
  needs_review: boolean;
  status_message: string | null;
}

interface DeliveryRow {
  status: string;
  cancel_reason: string | null;
}

describe('FinalizeTransactionUseCase over Postgres', () => {
  let app: DataSource;
  let owner: DataSource;
  let product: ProductRecord;
  let unitOfWork: TypeOrmUnitOfWork;
  let useCase: FinalizeTransactionUseCase;
  let transactionId: string;

  async function setup(stock: number, quantity: number): Promise<void> {
    product = buildProduct({ stock, nextCopyNumber: 4, editionSize: 10 });
    await resetTestDb();
    owner = await ownerTestDataSource();
    await owner.query(
      `INSERT INTO products
         (id, slug, name, description, image_path, price_in_cents, edition_size, stock, next_copy_number)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        product.id,
        product.slug,
        product.name,
        product.description,
        product.imagePath,
        product.priceInCents,
        product.editionSize,
        product.stock,
        product.nextCopyNumber,
      ],
    );
    app = await appDataSource(CHECKOUT_ENTITIES);
    unitOfWork = new TypeOrmUnitOfWork(app);
    const clock = new FixedClock('2026-12-13T10:20:00.000Z');
    useCase = new FinalizeTransactionUseCase(
      new TypeOrmTransactionRepository(app.manager),
      unitOfWork,
      clock,
    );
    const created = await seedTransaction(unitOfWork, product.id, { quantity });
    transactionId = created.id;
  }

  const transactionRow = async () =>
    (
      await owner.query<TransactionRow[]>(
        'SELECT status, needs_review, status_message FROM transactions WHERE id = $1',
        [transactionId],
      )
    )[0];

  const deliveryRow = async () =>
    (
      await owner.query<DeliveryRow[]>(
        'SELECT status, cancel_reason FROM deliveries WHERE transaction_id = $1',
        [transactionId],
      )
    )[0];

  const copies = async () =>
    (
      await owner.query<{ copy_number: number }[]>(
        'SELECT copy_number FROM assigned_copies WHERE transaction_id = $1 ORDER BY copy_number',
        [transactionId],
      )
    ).map((row) => row.copy_number);

  afterEach(async () => {
    await app.destroy();
    await owner.destroy();
  });

  it('expire moves a PENDING transaction to EXPIRED and restores the stock', async () => {
    await setup(3, 2);
    const result = await useCase.execute({ transactionId, outcome: { kind: 'expire' } });

    expect(result.ok && result.value.transaction.status).toBe('EXPIRED');
    expect((await transactionRow()).status).toBe('EXPIRED');
    expect((await deliveryRow()).status).toBe('CANCELLED');
    expect(await readStock(unitOfWork, product.id)).toBe(5);
  });

  it('late approval with stock re-reserves and assigns copies from next_copy_number', async () => {
    await setup(3, 2);
    await useCase.execute({ transactionId, outcome: { kind: 'expire' } });
    const result = await useCase.execute({ transactionId, outcome: APPROVED });

    expect(result.ok && result.value.transaction.status).toBe('APPROVED');
    expect((await transactionRow()).needs_review).toBe(false);
    expect(await readStock(unitOfWork, product.id)).toBe(3);
    expect(await copies()).toEqual([4, 5]);
    expect((await deliveryRow()).status).toBe('ASSIGNED');
  });

  it('late approval without stock is APPROVED with needs_review and a cancelled delivery', async () => {
    await setup(3, 2);
    await useCase.execute({ transactionId, outcome: { kind: 'expire' } });
    await owner.query('UPDATE products SET stock = 0 WHERE id = $1', [product.id]);
    const result = await useCase.execute({ transactionId, outcome: APPROVED });

    expect(result.ok && result.value.transaction.status).toBe('APPROVED');
    const row = await transactionRow();
    expect(row.needs_review).toBe(true);
    expect(row.status_message).toBe('OUT_OF_STOCK_AFTER_PAYMENT');
    const delivery = await deliveryRow();
    expect(delivery.status).toBe('CANCELLED');
    expect(delivery.cancel_reason).toBe('OUT_OF_STOCK_AFTER_PAYMENT');
    expect(await copies()).toEqual([]);
    expect(await readStock(unitOfWork, product.id)).toBe(0);
  });
});
