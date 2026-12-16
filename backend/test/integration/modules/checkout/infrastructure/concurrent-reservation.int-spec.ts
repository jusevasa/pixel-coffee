import { randomUUID } from 'node:crypto';
import { FakePaymentGateway } from '@test/fakes/fake-payment-gateway';
import { FakePaymentGatewayRegistry } from '@test/fakes/fake-payment-gateway-registry';
import { FixedClock } from '@test/fakes/fixed-clock';
import { CHECKOUT_ENTITIES } from '@test/support/checkout-entities';
import { insertProducts } from '@test/support/insert-products';
import { buildProduct } from '@test/support/product.factory';
import { appDataSource, ownerTestDataSource, resetTestDb } from '@test/support/test-db';
import { DataSource } from 'typeorm';
import { ProductRecord } from '@/modules/catalog/domain/interfaces/product.interface';
import { ProductEntity } from '@/modules/catalog/infrastructure/entities/product.entity';
import { TypeOrmProductReader } from '@/modules/catalog/infrastructure/readers/typeorm/typeorm-product.reader';
import { CreateTransactionPayload } from '@/modules/checkout/application/commands/create-transaction.command';
import { CheckoutRepositories } from '@/modules/checkout/application/interfaces/checkout-repositories.interface';
import { UnitOfWork } from '@/modules/checkout/application/ports/out/unit-of-work.port';
import { CreateTransactionUseCase } from '@/modules/checkout/application/use-cases/create-transaction.use-case';
import { FinalizeTransactionUseCase } from '@/modules/checkout/application/use-cases/finalize-transaction.use-case';
import { TypeOrmTransactionRepository } from '@/modules/checkout/infrastructure/repositories/typeorm/typeorm-transaction.repository';
import { TypeOrmUnitOfWork } from '@/modules/checkout/infrastructure/unit-of-work/typeorm/typeorm.unit-of-work';
import { cryptoIdGenerator } from '@/shared/adapters/crypto-id-generator';
import { AppErrors } from '@/shared/errors/app-errors';
import { AppError } from '@/shared/types/app-error.types';
import { Result } from '@/shared/types/result.types';
import { err } from '@/shared/utils/result';

const BUYERS = 2;

function meetingPoint(parties: number): () => Promise<void> {
  let arrived = 0;
  let open: () => void = () => undefined;
  const opened = new Promise<void>((resolve) => {
    open = resolve;
  });
  return () => {
    arrived += 1;
    if (arrived >= parties) open();
    return opened;
  };
}

class MeetingUnitOfWork implements UnitOfWork {
  constructor(
    private readonly inner: UnitOfWork,
    private readonly meet: () => Promise<void>,
  ) {}

  run<T>(
    work: (repos: CheckoutRepositories) => Promise<Result<T, AppError>>,
  ): Promise<Result<T, AppError>> {
    return this.inner.run(async (repos) => {
      await this.meet();
      return work(repos);
    });
  }
}

function inputFor(buyer: number, productIds: string[]): CreateTransactionPayload {
  return {
    items: productIds.map((productId) => ({ productId, quantity: 1 })),
    customer: {
      email: `comprador${buyer}@correo.com`,
      fullName: 'Laura Gómez',
      phone: '300 123 4567',
    },
    delivery: { cityCode: 'BOG', addressLine: 'Calle 45 # 12-30' },
    payment: {
      cardToken: `tok_test_${buyer}2345678`,
      installments: 1,
      brand: 'VISA',
      last4: '4242',
      acceptanceToken: 'aaaa.bbbb.cccc',
      personalAuthToken: 'aaaa.bbbb.cccc',
    },
  };
}

describe('Concurrent reservations over Postgres', () => {
  let app: DataSource | undefined;
  let owner: DataSource | undefined;
  let low: ProductRecord;
  let high: ProductRecord;
  let useCase: CreateTransactionUseCase;

  async function start(lowStock: number, highStock: number): Promise<DataSource> {
    await resetTestDb();
    const db = await ownerTestDataSource();
    owner = db;
    const [lowId, highId] = [randomUUID(), randomUUID()].sort();
    low = buildProduct({ id: lowId, stock: lowStock, nextCopyNumber: 11 - lowStock });
    high = buildProduct({ id: highId, stock: highStock, nextCopyNumber: 11 - highStock });
    await insertProducts(db.manager, [high, low]);
    const connection = await appDataSource(CHECKOUT_ENTITIES);
    app = connection;
    const reader = new TypeOrmTransactionRepository(connection.manager);
    const unitOfWork = new TypeOrmUnitOfWork(connection);
    const clock = new FixedClock('2026-12-14T15:00:00Z');
    useCase = new CreateTransactionUseCase(
      new TypeOrmProductReader(connection.getRepository(ProductEntity)),
      new FakePaymentGatewayRegistry([new FakePaymentGateway()]),
      reader,
      new MeetingUnitOfWork(unitOfWork, meetingPoint(BUYERS)),
      new FinalizeTransactionUseCase(reader, unitOfWork, clock),
      clock,
      cryptoIdGenerator,
    );
    return db;
  }

  const buyInOppositeOrders = () =>
    Promise.all([
      useCase.execute({ ...inputFor(1, [low.id, high.id]), idempotencyKey: randomUUID() }),
      useCase.execute({ ...inputFor(2, [high.id, low.id]), idempotencyKey: randomUUID() }),
    ]);

  const stocks = async (db: DataSource) =>
    (
      await db.query<{ id: string; stock: number }[]>('SELECT id, stock FROM products ORDER BY id')
    ).map((row) => row.stock);

  const transactionCount = async (db: DataSource) =>
    Number(
      (await db.query<{ count: string }[]>('SELECT count(*) AS count FROM transactions'))[0].count,
    );

  afterEach(async () => {
    await app?.destroy();
    await owner?.destroy();
    app = undefined;
    owner = undefined;
  });

  it('two buyers of the last copies in opposite orders: one gets both, the other every shortage', async () => {
    const db = await start(1, 1);

    const results = await buyInOppositeOrders();

    const winners = results.filter((result) => result.ok);
    const losers = results.filter((result) => !result.ok);
    expect(winners).toHaveLength(1);
    expect(winners[0].ok && winners[0].value.items).toHaveLength(2);
    expect(losers).toEqual([
      err(
        AppErrors.outOfStock([
          { productId: low.id, requested: 1, available: 0 },
          { productId: high.id, requested: 1, available: 0 },
        ]),
      ),
    ]);
    expect(await stocks(db)).toEqual([0, 0]);
    expect(await transactionCount(db)).toBe(1);
  });

  it('two creates with the same key and body racing for the last copy get the same transaction and reserve once', async () => {
    const db = await start(1, 1);
    const key = randomUUID();
    const input = inputFor(1, [low.id]);

    const results = await Promise.all([
      useCase.execute({ ...input, idempotencyKey: key }),
      useCase.execute({ ...input, idempotencyKey: key }),
    ]);

    const ids = results.map((result) => (result.ok ? result.value.transaction.id : result.error));
    expect(ids).toEqual([expect.any(String), expect.any(String)]);
    expect(new Set(ids).size).toBe(1);
    expect(await stocks(db)).toEqual([0, 1]);
    expect(await transactionCount(db)).toBe(1);
  });

  it('the buyer who loses one last copy reserves nothing, not even the work still in stock', async () => {
    const db = await start(1, 2);

    const results = await buyInOppositeOrders();

    const losers = results.filter((result) => !result.ok);
    expect(losers).toEqual([
      err(AppErrors.outOfStock([{ productId: low.id, requested: 1, available: 0 }])),
    ]);
    expect(await stocks(db)).toEqual([0, 1]);
    expect(await transactionCount(db)).toBe(1);
  });
});
