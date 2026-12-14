import { CustomerRecord } from '@/modules/checkout/domain/records/customer.record';
import { CustomerInput } from '@/modules/checkout/domain/records/customer-input';

export interface CustomerRepository {
  upsert(input: CustomerInput, now: Date): Promise<CustomerRecord>;
}

export const CUSTOMER_REPOSITORY = Symbol('CUSTOMER_REPOSITORY');
