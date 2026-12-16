import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import { CheckoutRepositories } from '@/modules/checkout/application/interfaces/checkout-repositories.interface';
import { UnitOfWork } from '@/modules/checkout/application/ports/out/unit-of-work.port';
import { TypeOrmCustomerRepository } from '@/modules/checkout/infrastructure/repositories/typeorm/typeorm-customer.repository';
import { TypeOrmDeliveryRepository } from '@/modules/checkout/infrastructure/repositories/typeorm/typeorm-delivery.repository';
import { TypeOrmInventoryRepository } from '@/modules/checkout/infrastructure/repositories/typeorm/typeorm-inventory.repository';
import { TypeOrmTransactionRepository } from '@/modules/checkout/infrastructure/repositories/typeorm/typeorm-transaction.repository';
import { AppErrors } from '@/shared/errors/app-errors';
import { AppError } from '@/shared/types/app-error.types';
import { Result } from '@/shared/types/result.types';

const UNIQUE_VIOLATION = '23505';
const IDEMPOTENCY_CONSTRAINT = 'transactions_idempotency_key_key';

class RolledBack extends Error {
  constructor(readonly result: Result<never, AppError>) {
    super('rolled back');
  }
}

function isIdempotencyViolation(error: unknown): boolean {
  const driver = (error as { driverError?: { code?: string; constraint?: string } }).driverError;
  return driver?.code === UNIQUE_VIOLATION && driver.constraint === IDEMPOTENCY_CONSTRAINT;
}

function repositoriesFor(manager: EntityManager): CheckoutRepositories {
  return {
    transactions: new TypeOrmTransactionRepository(manager),
    customers: new TypeOrmCustomerRepository(manager),
    deliveries: new TypeOrmDeliveryRepository(manager),
    inventory: new TypeOrmInventoryRepository(manager),
  };
}

@Injectable()
export class TypeOrmUnitOfWork implements UnitOfWork {
  constructor(private readonly dataSource: DataSource) {}

  async run<T>(
    work: (repos: CheckoutRepositories) => Promise<Result<T, AppError>>,
  ): Promise<Result<T, AppError>> {
    try {
      return await this.dataSource.transaction(async (manager) => {
        const result = await work(repositoriesFor(manager));
        if (!result.ok) throw new RolledBack(result);
        return result;
      });
    } catch (error) {
      if (error instanceof RolledBack) return error.result;
      if (isIdempotencyViolation(error)) {
        return { ok: false, error: AppErrors.conflict('DUPLICATE_IDEMPOTENCY_KEY') };
      }
      throw error;
    }
  }
}
