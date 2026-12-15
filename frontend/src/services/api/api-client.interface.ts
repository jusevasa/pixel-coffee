import type { RequestOptions } from '@/services/api/request-options.types';
import type { AcceptanceTokens } from '@/services/types/acceptance-tokens';
import type { CreateTransactionInput } from '@/services/types/create-transaction-input';
import type { DeliveryOptions } from '@/services/types/delivery';
import type { PaymentConfig } from '@/services/types/payment-config';
import type { Product } from '@/services/types/product';
import type { ProductFilters } from '@/services/types/product-filters';
import type { Quote, QuoteRequest } from '@/services/types/quote';
import type { TransactionView } from '@/services/types/transaction-view';

export interface ApiClient {
  listProducts(options?: RequestOptions): Promise<Product[]>;
  searchProducts(filters: ProductFilters, options?: RequestOptions): Promise<Product[]>;
  getProduct(slug: string, options?: RequestOptions): Promise<Product>;
  getDeliveryOptions(options?: RequestOptions): Promise<DeliveryOptions>;
  getAcceptanceTokens(options?: RequestOptions): Promise<AcceptanceTokens>;
  getPaymentConfig(options?: RequestOptions): Promise<PaymentConfig>;
  quote(req: QuoteRequest, options?: RequestOptions): Promise<Quote>;
  createTransaction(
    input: CreateTransactionInput,
    idempotencyKey: string,
    options?: RequestOptions,
  ): Promise<TransactionView>;
  getTransaction(id: string, options?: RequestOptions): Promise<TransactionView>;
}
