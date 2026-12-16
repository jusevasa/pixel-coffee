import { CustomerRepository } from '@/modules/checkout/application/ports/out/repositories/customer.repository.port';
import { CustomerRecord } from '@/modules/checkout/domain/interfaces/customer.interface';
import { CustomerInput } from '@/modules/checkout/domain/interfaces/customer-input.interface';
import { InMemoryCheckoutDb } from './in-memory-checkout-db';

export class FakeCustomerRepository implements CustomerRepository {
  constructor(private readonly db: InMemoryCheckoutDb) {}

  upsert(input: CustomerInput): Promise<CustomerRecord> {
    const email = input.email.toLowerCase();
    const existing = [...this.db.customers.values()].find((c) => c.email.toLowerCase() === email);
    if (existing) {
      existing.fullName = input.fullName;
      existing.phone = input.phone;
      return Promise.resolve({ ...existing });
    }
    this.db.customerSeq += 1;
    const created: CustomerRecord = {
      id: `customer-${this.db.customerSeq}`,
      email: input.email,
      fullName: input.fullName,
      phone: input.phone,
    };
    this.db.customers.set(created.id, created);
    return Promise.resolve({ ...created });
  }
}
