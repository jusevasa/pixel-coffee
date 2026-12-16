import { CheckoutRepositories } from '@/modules/checkout/application/interfaces/checkout-repositories.interface';
import { FakeCustomerRepository } from './fake-customer.repository';
import { FakeDeliveryRepository } from './fake-delivery.repository';
import { FakeInventoryRepository } from './fake-inventory.repository';
import { FakeTransactionRepository } from './fake-transaction.repository';
import { InMemoryCheckoutDb } from './in-memory-checkout-db';

export function fakeCheckoutRepositories(db: InMemoryCheckoutDb): CheckoutRepositories {
  return {
    transactions: new FakeTransactionRepository(db),
    customers: new FakeCustomerRepository(db),
    deliveries: new FakeDeliveryRepository(db),
    inventory: new FakeInventoryRepository(db),
  };
}
