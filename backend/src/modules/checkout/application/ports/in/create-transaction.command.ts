import { CreateTransactionInput } from '@/modules/checkout/application/ports/in/create-transaction.input';

export interface CreateTransactionCommand {
  input: CreateTransactionInput;
  idempotencyKey: string;
}
