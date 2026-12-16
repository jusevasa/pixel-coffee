import type { AppConfig } from '@/config';
import { REQUEST_TIMEOUT_MS } from '@/services/api/api.constants';
import { ApiError } from '@/services/api/api.error';
import type { ApiClient } from '@/services/api/api-client.interface';
import { createOrderKeys } from '@/services/api/create-order-keys';
import { NetworkError } from '@/services/api/network.error';
import type { OrderKeys } from '@/services/api/order-keys.interface';
import { RequestAbortedError } from '@/services/api/request-aborted.error';
import type { RequestOptions } from '@/services/api/request-options.types';
import { withTimeout } from '@/services/api/with-timeout';
import type { AcceptanceTokens } from '@/services/types/acceptance-tokens';
import type { CreateTransactionInput } from '@/services/types/create-transaction-input';
import type { DeliveryOptions } from '@/services/types/delivery';
import type { PaymentConfig } from '@/services/types/payment-config';
import type { Product } from '@/services/types/product';
import type { ProductFilters } from '@/services/types/product-filters';
import type { Quote } from '@/services/types/quote';
import type { StockShortage } from '@/services/types/stock-shortage';
import type { TransactionView } from '@/services/types/transaction-view';

const GENERIC_MESSAGE = 'Algo salió mal. Intenta de nuevo.';

type CreatedTransaction = TransactionView & { accessToken?: unknown };

interface Envelope {
  error?: { code?: unknown; message?: unknown; fields?: unknown; shortages?: unknown };
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function isShortage(value: unknown): value is StockShortage {
  if (typeof value !== 'object' || value === null) return false;
  const entry = value as Record<string, unknown>;
  return (
    typeof entry.productId === 'string' &&
    typeof entry.requested === 'number' &&
    typeof entry.available === 'number'
  );
}

function parseShortages(raw: unknown): StockShortage[] {
  return Array.isArray(raw) ? raw.filter(isShortage) : [];
}

function toApiError(status: number, body: unknown): ApiError {
  const error = (body as Envelope | null)?.error;
  if (error && typeof error.code === 'string') {
    const message = typeof error.message === 'string' ? error.message : GENERIC_MESSAGE;
    const fields = (error.fields ?? {}) as Record<string, string>;
    return new ApiError(status, error.code, message, fields, parseShortages(error.shortages));
  }
  return new ApiError(status, `HTTP_${status}`, GENERIC_MESSAGE);
}

function toSearchPath(filters: ProductFilters): string {
  const params = new URLSearchParams();
  if (filters.q !== undefined) params.set('q', filters.q);
  if (filters.availability !== undefined) params.set('availability', filters.availability);
  if (filters.maxPriceInCents !== undefined) {
    params.set('maxPriceInCents', String(filters.maxPriceInCents));
  }
  const queryString = params.toString();
  return queryString ? `/products?${queryString}` : '/products';
}

export function createApiClient(
  config: AppConfig,
  fetchFn: typeof fetch = globalThis.fetch.bind(globalThis),
  orderKeys: OrderKeys = createOrderKeys(null),
): ApiClient {
  async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const callerSignal = init.signal;
    const signal = withTimeout(callerSignal, REQUEST_TIMEOUT_MS);
    const abortion = () => (callerSignal?.aborted ? new RequestAbortedError() : new NetworkError());
    if (signal.aborted) throw abortion();
    let response: Response;
    try {
      response = await fetchFn(`${config.apiBaseUrl}${path}`, { ...init, signal });
    } catch {
      throw abortion();
    }
    const body = await readJson(response);
    if (signal.aborted) throw abortion();
    if (!response.ok) throw toApiError(response.status, body);
    return body as T;
  }

  function post<T>(
    path: string,
    payload: unknown,
    headers: Record<string, string> = {},
    options?: RequestOptions,
  ) {
    return request<T>(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(payload),
      signal: options?.signal,
    });
  }

  function get<T>(path: string, options?: RequestOptions, headers: Record<string, string> = {}) {
    return request<T>(path, { headers, signal: options?.signal });
  }

  async function createTransaction(
    input: CreateTransactionInput,
    idempotencyKey: string,
    options?: RequestOptions,
  ): Promise<TransactionView> {
    const { accessToken, ...view } = await post<CreatedTransaction>(
      '/transactions',
      input,
      { 'Idempotency-Key': idempotencyKey },
      options,
    );
    if (typeof accessToken === 'string') orderKeys.remember(view.id, accessToken);
    return view;
  }

  function getTransaction(id: string, options?: RequestOptions): Promise<TransactionView> {
    const key = orderKeys.find(id);
    const headers: Record<string, string> = key === null ? {} : { Authorization: `Bearer ${key}` };
    return get<TransactionView>(`/transactions/${encodeURIComponent(id)}`, options, headers);
  }

  return {
    listProducts: (options) => get<Product[]>('/products', options),
    searchProducts: (filters, options) => get<Product[]>(toSearchPath(filters), options),
    getProduct: (slug, options) => get<Product>(`/products/${encodeURIComponent(slug)}`, options),
    getDeliveryOptions: (options) => get<DeliveryOptions>('/delivery/cities', options),
    getAcceptanceTokens: (options) => get<AcceptanceTokens>('/payments/acceptance-tokens', options),
    getPaymentConfig: (options) => get<PaymentConfig>('/payments/config', options),
    quote: (req, options) => post<Quote>('/transactions/quote', req, {}, options),
    createTransaction,
    getTransaction,
  };
}
