import { CustomerRecord } from '@/modules/checkout/domain/interfaces/customer.interface';
import { CustomerInput } from '@/modules/checkout/domain/interfaces/customer-input.interface';

export abstract class CustomerRepository {
  abstract upsert(input: CustomerInput, now: Date): Promise<CustomerRecord>;
}
