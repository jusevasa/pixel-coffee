import { CustomerRepository } from '@/modules/checkout/application/ports/out/customer.repository.port';
import { DeliveryRepository } from '@/modules/checkout/application/ports/out/delivery.repository.port';
import { InventoryRepository } from '@/modules/checkout/application/ports/out/inventory.repository.port';
import { TransactionRepository } from '@/modules/checkout/application/ports/out/transaction.repository.port';
import { AppError } from '@/shared/types/app-error.types';
import { Result } from '@/shared/types/result.types';

export interface CheckoutRepositories {
  transactions: TransactionRepository;
  customers: CustomerRepository;
  deliveries: DeliveryRepository;
  inventory: InventoryRepository;
}

export interface UnitOfWork {
  run<T>(
    work: (repos: CheckoutRepositories) => Promise<Result<T, AppError>>,
  ): Promise<Result<T, AppError>>;
}

export const UNIT_OF_WORK = Symbol('UNIT_OF_WORK');
