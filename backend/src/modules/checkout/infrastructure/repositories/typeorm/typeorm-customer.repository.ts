import { EntityManager } from 'typeorm';
import { CustomerRepository } from '@/modules/checkout/application/ports/out/repositories/customer.repository.port';
import { CustomerRecord } from '@/modules/checkout/domain/interfaces/customer.interface';
import { CustomerInput } from '@/modules/checkout/domain/interfaces/customer-input.interface';

export class TypeOrmCustomerRepository implements CustomerRepository {
  constructor(private readonly manager: EntityManager) {}

  async upsert(input: CustomerInput, now: Date): Promise<CustomerRecord> {
    const rows: {
      id: string;
      email: string;
      full_name: string;
      phone: string;
    }[] = await this.manager.query(
      `INSERT INTO customers (email, full_name, phone, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $4)
       ON CONFLICT (email) DO UPDATE
         SET full_name = EXCLUDED.full_name, phone = EXCLUDED.phone, updated_at = EXCLUDED.updated_at
       RETURNING id, email, full_name, phone`,
      [input.email, input.fullName, input.phone, now],
    );
    const row = rows[0];
    return { id: row.id, email: row.email, fullName: row.full_name, phone: row.phone };
  }
}
