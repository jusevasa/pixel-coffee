import { CustomerRepository } from '@/modules/checkout/application/ports/out/repositories/customer.repository.port';
import { DeliveryRepository } from '@/modules/checkout/application/ports/out/repositories/delivery.repository.port';
import { InventoryRepository } from '@/modules/checkout/application/ports/out/repositories/inventory.repository.port';
import { TransactionRepository } from '@/modules/checkout/application/ports/out/repositories/transaction.repository.port';

export interface CheckoutRepositories {
  transactions: TransactionRepository;
  customers: CustomerRepository;
  deliveries: DeliveryRepository;
  inventory: InventoryRepository;
}
