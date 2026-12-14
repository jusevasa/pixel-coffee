import type { AppConfig } from '@/config';
import { REQUEST_TIMEOUT_MS } from '@/services/api/api.constants';
import { ApiError } from '@/services/api/api.error';
import type { ApiClient } from '@/services/api/api-client.interface';
import { NetworkError } from '@/services/api/network.error';
import { withTimeout } from '@/services/api/with-timeout';
import type { AcceptanceTokens } from '@/services/types/acceptance-tokens';
import type { DeliveryOptions } from '@/services/types/delivery';
import type { PaymentConfig } from '@/services/types/payment-config';
import type { Product } from '@/services/types/product';
import type { Quote } from '@/services/types/quote';
import type { TransactionView } from '@/services/types/transaction-view';

const GENERIC_MESSAGE = 'Algo salió mal. Intenta de nuevo.';

interface Envelope {
  error?: { code?: unknown; message?: unknown; fields?: unknown };
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function toApiError(status: number, body: unknown): ApiError {
  const error = (body as Envelope | null)?.error;
  if (error && typeof error.code === 'string') {
    const message = typeof error.message === 'string' ? error.message : GENERIC_MESSAGE;
    const fields = (error.fields ?? {}) as Record<string, string>;
    return new ApiError(status, error.code, message, fields);
  }
  return new ApiError(status, `HTTP_${status}`, GENERIC_MESSAGE);
}

export function createApiClient(
  config: AppConfig,
  fetchFn: typeof fetch = globalThis.fetch.bind(globalThis),
): ApiClient {
  async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const signal = withTimeout(init.signal, REQUEST_TIMEOUT_MS);
    let response: Response;
    try {
      response = await fetchFn(`${config.apiBaseUrl}${path}`, { ...init, signal });
    } catch {
      throw new NetworkError();
    }
    const body = await readJson(response);
    if (signal.aborted) throw new NetworkError();
    if (!response.ok) throw toApiError(response.status, body);
    return body as T;
  }

  function post<T>(path: string, payload: unknown, headers: Record<string, string> = {}) {
    return request<T>(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(payload),
    });
  }

  return {
    listProducts: () => request<Product[]>('/products'),
    getProduct: (slug) => request<Product>(`/products/${encodeURIComponent(slug)}`),
    getDeliveryOptions: () => request<DeliveryOptions>('/delivery/cities'),
    getAcceptanceTokens: () => request<AcceptanceTokens>('/payments/acceptance-tokens'),
    getPaymentConfig: () => request<PaymentConfig>('/payments/config'),
    quote: (req) => post<Quote>('/transactions/quote', req),
    createTransaction: (input, idempotencyKey) =>
      post<TransactionView>('/transactions', input, { 'Idempotency-Key': idempotencyKey }),
    getTransaction: (id) => request<TransactionView>(`/transactions/${encodeURIComponent(id)}`),
  };
}
