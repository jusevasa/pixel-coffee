import { randomUUID } from 'node:crypto';
import { FixedClock } from '@test/fakes/fixed-clock';
import { buildNewTransactionItem } from '@test/support/checkout.factory';
import { readStock, seedTransaction } from '@test/support/checkout-contract/checkout-seed';
import { CHECKOUT_ENTITIES } from '@test/support/checkout-entities';
import { insertProducts } from '@test/support/insert-products';
import { buildProduct } from '@test/support/product.factory';
import { appDataSource, ownerTestDataSource, resetTestDb } from '@test/support/test-db';
import { DataSource } from 'typeorm';
import { ProductRecord } from '@/modules/catalog/domain/interfaces/product.interface';
import { Outcome } from '@/modules/checkout/application/types/finalize-outcome.types';
import { FinalizeTransactionUseCase } from '@/modules/checkout/application/use-cases/finalize-transaction.use-case';
import { NewTransaction } from '@/modules/checkout/domain/interfaces/new-transaction.interface';
import { TypeOrmTransactionRepository } from '@/modules/checkout/infrastructure/repositories/typeorm/typeorm-transaction.repository';
import { TypeOrmUnitOfWork } from '@/modules/checkout/infrastructure/unit-of-work/typeorm/typeorm.unit-of-work';
import { GatewayStatus } from '@/modules/payments/domain/enums/gateway-status.enum';
import { AppErrors } from '@/shared/errors/app-errors';
import { err } from '@/shared/utils/result';

let paidInCents = 0;

function gatewayOutcome(status: GatewayStatus, statusMessage: string): Outcome {
  return {
    kind: 'gateway',
    result: {
      id: 'acquirer-late',
      reference: 'PXL-1',
      status,
      statusMessage,
      amountInCents: paidInCents,
      currency: 'COP',
    },
  };
}

const approved = (): Outcome => gatewayOutcome(GatewayStatus.Approved, 'Aprobada');
const declined = (): Outcome => gatewayOutcome(GatewayStatus.Declined, 'Rechazada');

interface TransactionRow {
  status: string;
  needs_review: boolean;
  status_message: string | null;
}

interface DeliveryRow {
  status: string;
  cancel_reason: string | null;
}

interface ProductRow {
  stock: number;
  next_copy_number: number;
}

describe('FinalizeTransactionUseCase over Postgres', () => {
  let app: DataSource;
  let owner: DataSource;
  let product: ProductRecord;
  let unitOfWork: TypeOrmUnitOfWork;
  let useCase: FinalizeTransactionUseCase;
  let transactionId: string;

  async function start(products: ProductRecord[]): Promise<void> {
    await resetTestDb();
    owner = await ownerTestDataSource();
    await insertProducts(owner.manager, products);
    app = await appDataSource(CHECKOUT_ENTITIES);
    unitOfWork = new TypeOrmUnitOfWork(app);
    const clock = new FixedClock('2026-12-13T10:20:00.000Z');
    useCase = new FinalizeTransactionUseCase(
      new TypeOrmTransactionRepository(app.manager),
      unitOfWork,
      clock,
    );
  }

  async function setup(stock: number, quantity: number): Promise<void> {
    product = buildProduct({ stock, nextCopyNumber: 4, editionSize: 10 });
    await start([product]);
    const created = await seedTransaction(unitOfWork, product.id, { quantity });
    transactionId = created.id;
    paidInCents = created.amounts.totalInCents;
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

  const productRow = async (id: string) =>
    (
      await owner.query<ProductRow[]>(
        'SELECT stock, next_copy_number FROM products WHERE id = $1',
        [id],
      )
    )[0];

  const copiesOf = async (productId: string) =>
    (
      await owner.query<{ copy_number: number }[]>(
        `SELECT c.copy_number FROM assigned_copies c
         JOIN transaction_items i ON i.id = c.transaction_item_id
         WHERE i.transaction_id = $1 AND i.product_id = $2
         ORDER BY c.copy_number`,
        [transactionId, productId],
      )
    ).map((row) => row.copy_number);

  const copies = () => copiesOf(product.id);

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
    const result = await useCase.execute({ transactionId, outcome: approved() });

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
    const result = await useCase.execute({ transactionId, outcome: approved() });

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

  describe('with two works in one purchase', () => {
    let first: ProductRecord;
    let second: ProductRecord;

    async function setupTwo(
      firstQuantity: number,
      secondQuantity: number,
      secondOverrides: Partial<ProductRecord> = {},
    ): Promise<NewTransaction> {
      const [lowId, highId] = [randomUUID(), randomUUID()].sort();
      first = buildProduct({ id: lowId, name: 'Zumo lunar', stock: 3, nextCopyNumber: 4 });
      second = buildProduct({
        id: highId,
        name: 'Avena cósmica',
        stock: 5,
        nextCopyNumber: 2,
        ...secondOverrides,
      });
      await start([second, first]);
      const created = await seedTransaction(unitOfWork, first.id, {
        items: [
          buildNewTransactionItem(second.id, { quantity: secondQuantity }),
          buildNewTransactionItem(first.id, { quantity: firstQuantity }),
        ],
      });
      transactionId = created.id;
      paidInCents = created.amounts.totalInCents;
      return created;
    }

    it('approve numbers the copies of each work from its own next_copy_number', async () => {
      await setupTwo(2, 1);

      const result = await useCase.execute({ transactionId, outcome: approved() });

      expect(result.ok && result.value.transaction.status).toBe('APPROVED');
      expect(await copiesOf(first.id)).toEqual([4, 5]);
      expect(await copiesOf(second.id)).toEqual([2]);
      expect(await productRow(first.id)).toEqual({ stock: 3, next_copy_number: 6 });
      expect(await productRow(second.id)).toEqual({ stock: 5, next_copy_number: 3 });
      expect((await deliveryRow()).status).toBe('ASSIGNED');
      expect(result.ok && result.value.items.map((line) => line.assignedCopies)).toEqual([
        [2],
        [4, 5],
      ]);
    });

    it('decline releases the stock of every item', async () => {
      await setupTwo(2, 1);

      const result = await useCase.execute({ transactionId, outcome: declined() });

      expect(result.ok && result.value.transaction.status).toBe('DECLINED');
      expect((await productRow(first.id)).stock).toBe(5);
      expect((await productRow(second.id)).stock).toBe(6);
      expect((await deliveryRow()).status).toBe('CANCELLED');
    });

    it('approve after EXPIRED with both works in stock reserves both and assigns copies to each item', async () => {
      await setupTwo(2, 1);
      await useCase.execute({ transactionId, outcome: { kind: 'expire' } });
      expect((await productRow(first.id)).stock).toBe(5);
      expect((await productRow(second.id)).stock).toBe(6);

      const result = await useCase.execute({ transactionId, outcome: approved() });

      expect(result.ok && result.value.transaction.status).toBe('APPROVED');
      const row = await transactionRow();
      expect(row.status).toBe('APPROVED');
      expect(row.needs_review).toBe(false);
      expect(await productRow(first.id)).toEqual({ stock: 3, next_copy_number: 6 });
      expect(await productRow(second.id)).toEqual({ stock: 5, next_copy_number: 3 });
      expect(await copiesOf(first.id)).toEqual([4, 5]);
      expect(await copiesOf(second.id)).toEqual([2]);
      expect((await deliveryRow()).status).toBe('ASSIGNED');
    });

    it('late approval with one work short goes to review and touches no stock', async () => {
      await setupTwo(2, 1);
      await useCase.execute({ transactionId, outcome: { kind: 'expire' } });
      await owner.query('UPDATE products SET stock = 0 WHERE id = $1', [second.id]);

      const result = await useCase.execute({ transactionId, outcome: approved() });

      expect(result.ok && result.value.transaction.status).toBe('APPROVED');
      const row = await transactionRow();
      expect(row.needs_review).toBe(true);
      expect(row.status_message).toBe('OUT_OF_STOCK_AFTER_PAYMENT');
      expect(await productRow(first.id)).toEqual({ stock: 5, next_copy_number: 4 });
      expect(await productRow(second.id)).toEqual({ stock: 0, next_copy_number: 2 });
      expect(await copiesOf(first.id)).toEqual([]);
      expect(await copiesOf(second.id)).toEqual([]);
      expect((await deliveryRow()).cancel_reason).toBe('OUT_OF_STOCK_AFTER_PAYMENT');
    });

    it('an exhausted edition on the second item rolls back the whole approval', async () => {
      await setupTwo(2, 2, { nextCopyNumber: 10, editionSize: 10 });

      const result = await useCase.execute({ transactionId, outcome: approved() });

      expect(result).toEqual(err(AppErrors.conflict('EDITION_EXHAUSTED')));
      expect((await transactionRow()).status).toBe('PENDING');
      expect(await copiesOf(first.id)).toEqual([]);
      expect(await copiesOf(second.id)).toEqual([]);
      expect(await productRow(first.id)).toEqual({ stock: 3, next_copy_number: 4 });
      expect(await productRow(second.id)).toEqual({ stock: 5, next_copy_number: 10 });
      expect((await deliveryRow()).status).toBe('PENDING');
    });
  });
});
