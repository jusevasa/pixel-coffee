import type { AcceptanceTokens } from '@/services/types/acceptance-tokens';
import type { CreateTransactionInput } from '@/services/types/create-transaction-input';
import type { DeliveryOptions } from '@/services/types/delivery';
import type { PaymentConfig } from '@/services/types/payment-config';
import type { Product } from '@/services/types/product';
import type { Quote, QuoteRequest } from '@/services/types/quote';
import type { TransactionView } from '@/services/types/transaction-view';

export interface ApiClient {
  listProducts(): Promise<Product[]>;
  getProduct(slug: string): Promise<Product>;
  getDeliveryOptions(): Promise<DeliveryOptions>;
  getAcceptanceTokens(): Promise<AcceptanceTokens>;
  getPaymentConfig(): Promise<PaymentConfig>;
  quote(req: QuoteRequest): Promise<Quote>;
  createTransaction(
    input: CreateTransactionInput,
    idempotencyKey: string,
  ): Promise<TransactionView>;
  getTransaction(id: string): Promise<TransactionView>;
}
