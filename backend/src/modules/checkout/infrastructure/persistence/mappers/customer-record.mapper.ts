import { CustomerRecord } from '@/modules/checkout/domain/interfaces/customer.interface';
import { CustomerOrmEntity } from '@/modules/checkout/infrastructure/persistence/entities/customer.orm-entity';

export function toCustomerRecord(row: CustomerOrmEntity): CustomerRecord {
  return { id: row.id, email: row.email, fullName: row.fullName, phone: row.phone };
}
