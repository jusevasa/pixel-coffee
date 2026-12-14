import type { AppConfig } from '@/config';
import type {
  AcceptanceTokens,
  CreateTransactionInput,
  DeliveryOptions,
  Product,
  Quote,
  QuoteRequest,
  TransactionView,
} from './types';

const GENERIC_MESSAGE = 'Algo salió mal. Intenta de nuevo.';
const NETWORK_MESSAGE = 'No pudimos conectar con el servidor';
export const REQUEST_TIMEOUT_MS = 15_000;

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields: Record<string, string>;

  constructor(status: number, code: string, message: string, fields: Record<string, string> = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

export class NetworkError extends Error {
  constructor(message: string = NETWORK_MESSAGE) {
    super(message);
    this.name = 'NetworkError';
  }
}

export interface ApiClient {
  listProducts(): Promise<Product[]>;
  getProduct(slug: string): Promise<Product>;
  getDeliveryOptions(): Promise<DeliveryOptions>;
  getAcceptanceTokens(): Promise<AcceptanceTokens>;
  getTokenizationKey(): Promise<string>;
  quote(req: QuoteRequest): Promise<Quote>;
  createTransaction(
    input: CreateTransactionInput,
    idempotencyKey: string,
  ): Promise<TransactionView>;
  getTransaction(id: string): Promise<TransactionView>;
}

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

export function withTimeout(signal: AbortSignal | null | undefined, ms: number): AbortSignal {
  const timeout = AbortSignal.timeout(ms);
  return signal ? AbortSignal.any([signal, timeout]) : timeout;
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
    getTokenizationKey: async () =>
      (await request<{ publicKey: string }>('/payments/tokenization-key')).publicKey,
    quote: (req) => post<Quote>('/transactions/quote', req),
    createTransaction: (input, idempotencyKey) =>
      post<TransactionView>('/transactions', input, { 'Idempotency-Key': idempotencyKey }),
    getTransaction: (id) => request<TransactionView>(`/transactions/${encodeURIComponent(id)}`),
  };
}
