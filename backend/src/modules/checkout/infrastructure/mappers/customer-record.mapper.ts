import { CustomerRecord } from '@/modules/checkout/domain/interfaces/customer.interface';
import { CustomerEntity } from '@/modules/checkout/infrastructure/entities/customer.entity';

export function toCustomerRecord(row: CustomerEntity): CustomerRecord {
  return { id: row.id, email: row.email, fullName: row.fullName, phone: row.phone };
}
