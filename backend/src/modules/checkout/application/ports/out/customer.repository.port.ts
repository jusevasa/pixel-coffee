import { CustomerRecord } from '@/modules/checkout/domain/interfaces/customer.interface';
import { CustomerInput } from '@/modules/checkout/domain/interfaces/customer-input.interface';

export interface CustomerRepository {
  upsert(input: CustomerInput, now: Date): Promise<CustomerRecord>;
}

export const CUSTOMER_REPOSITORY = Symbol('CUSTOMER_REPOSITORY');
