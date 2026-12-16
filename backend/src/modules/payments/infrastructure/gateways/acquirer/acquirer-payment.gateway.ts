import { Logger } from '@nestjs/common';
import { AppConfig } from '@/config/app-config';
import { PaymentGateway } from '@/modules/payments/application/ports/out/payment-gateway.port';
import { AcceptanceTokens } from '@/modules/payments/domain/interfaces/acceptance-tokens.interface';
import { ChargeRequest } from '@/modules/payments/domain/interfaces/charge-request.interface';
import { GatewayTransaction } from '@/modules/payments/domain/interfaces/gateway-transaction.interface';
import { isGatewayStatus } from '@/modules/payments/domain/services/gateway-status';
import { signIntegrity } from '@/modules/payments/infrastructure/gateways/acquirer/acquirer-signatures';
import { AppErrors } from '@/shared/errors/app-errors';
import { AppError } from '@/shared/types/app-error.types';
import { Result } from '@/shared/types/result.types';
import { err, map, ok } from '@/shared/utils/result';

const REQUEST_TIMEOUT_MS = 10_000;
const COLOMBIA_PHONE_PREFIX = '57';
const TOKENIZATION_KEY_TTL_MS = 3_600_000;
const PEM_PUBLIC_KEY_HEADER = '-----BEGIN PUBLIC KEY-----';

type Json = Record<string, unknown>;

type Outcome =
  | { kind: 'success'; status: number; body: unknown }
  | { kind: 'client-error'; status: number; body: unknown }
  | { kind: 'not-found' }
  | { kind: 'unavailable' };

function asRecord(value: unknown): Json | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Json)
    : null;
}

function readString(source: Json | null, key: string): string | null {
  const value = source?.[key];
  return typeof value === 'string' ? value : null;
}

function readNumber(source: Json | null, key: string): number | null {
  const value = source?.[key];
  return typeof value === 'number' ? value : null;
}

export class AcquirerPaymentGateway implements PaymentGateway {
  readonly provider = 'acquirer';
  readonly displayName: string;

  private readonly logger = new Logger(AcquirerPaymentGateway.name);

  private cachedTokenizationKey: { value: string; expiresAt: number } | null = null;

  constructor(
    private readonly config: AppConfig['acquirer'],
    private readonly fetchFn: typeof fetch,
    private readonly now: () => number = Date.now,
  ) {
    this.displayName = config.displayName;
  }

  async getClientConfig(): Promise<Result<Record<string, string>, AppError>> {
    const encryptionKey = await this.tokenizationKey();
    return map(encryptionKey, (key) => ({
      publicKey: this.config.publicKey,
      apiUrl: this.config.apiUrl,
      encryptionKey: key,
    }));
  }

  async getAcceptanceTokens(): Promise<Result<AcceptanceTokens, AppError>> {
    const outcome = await this.send('GET', '/merchants/info', {
      'x-merchant-public-key': this.config.publicKey,
    });
    if (outcome.kind !== 'success') return err(AppErrors.gatewayUnavailable());
    const data = asRecord(asRecord(outcome.body)?.data);
    const acceptance = asRecord(data?.presigned_acceptance);
    const personal = asRecord(data?.presigned_personal_data_auth);
    const tokens: AcceptanceTokens | null = this.buildTokens(acceptance, personal);
    if (tokens === null) {
      this.logger.error('La pasarela devolvió tokens de aceptación con forma inesperada');
      return err(AppErrors.gatewayUnavailable());
    }
    return ok(tokens);
  }

  async charge(request: ChargeRequest): Promise<Result<GatewayTransaction, AppError>> {
    const body = {
      acceptance_token: request.acceptanceToken,
      accept_personal_auth: request.personalAuthToken,
      amount_in_cents: request.amountInCents,
      currency: 'COP',
      signature: signIntegrity(
        { reference: request.reference, amountInCents: request.amountInCents, currency: 'COP' },
        this.config.integritySecret,
      ),
      customer_email: request.customerEmail,
      reference: request.reference,
      payment_method: {
        type: 'CARD',
        token: request.cardToken,
        installments: request.installments,
      },
      customer_data: {
        full_name: request.customerFullName,
        phone_number: `${COLOMBIA_PHONE_PREFIX}${request.customerPhone}`,
      },
    };
    const outcome = await this.send('POST', '/transactions', this.privateHeaders(), body);
    if (outcome.kind === 'client-error') {
      this.logGatewayError('charge', outcome.status, outcome.body);
      if (outcome.status === 400 || outcome.status === 422) {
        return err(AppErrors.paymentRejected());
      }
      return err(AppErrors.gatewayUnavailable());
    }
    if (outcome.kind !== 'success') return err(AppErrors.gatewayUnavailable());
    return this.toTransaction(asRecord(asRecord(outcome.body)?.data));
  }

  async findById(id: string): Promise<Result<GatewayTransaction | null, AppError>> {
    const outcome = await this.send(
      'GET',
      `/transactions/${encodeURIComponent(id)}`,
      this.privateHeaders(),
    );
    if (outcome.kind === 'not-found') return ok(null);
    if (outcome.kind !== 'success') return err(AppErrors.gatewayUnavailable());
    return this.toTransaction(asRecord(asRecord(outcome.body)?.data));
  }

  async findByReference(reference: string): Promise<Result<GatewayTransaction | null, AppError>> {
    const outcome = await this.send(
      'GET',
      `/transactions?reference=${encodeURIComponent(reference)}`,
      this.privateHeaders(),
    );
    if (outcome.kind !== 'success') return err(AppErrors.gatewayUnavailable());
    const list = asRecord(outcome.body)?.data;
    if (!Array.isArray(list)) return err(AppErrors.gatewayUnavailable());
    if (list.length === 0) return ok(null);
    return this.toTransaction(asRecord(list[0]));
  }

  private async tokenizationKey(): Promise<Result<string, AppError>> {
    if (this.cachedTokenizationKey !== null && this.now() < this.cachedTokenizationKey.expiresAt) {
      return ok(this.cachedTokenizationKey.value);
    }
    const outcome = await this.send('GET', '/tokens/keys/tokenization', {
      authorization: `Bearer ${this.config.publicKey}`,
    });
    if (outcome.kind !== 'success') return err(AppErrors.gatewayUnavailable());
    const publicKey = readString(asRecord(asRecord(outcome.body)?.data), 'publicKey');
    if (publicKey === null || !publicKey.startsWith(PEM_PUBLIC_KEY_HEADER)) {
      this.logger.error('La pasarela devolvió la llave de tokenización con forma inesperada');
      return err(AppErrors.gatewayUnavailable());
    }
    this.cachedTokenizationKey = {
      value: publicKey,
      expiresAt: this.now() + TOKENIZATION_KEY_TTL_MS,
    };
    return ok(publicKey);
  }

  private buildTokens(acceptance: Json | null, personal: Json | null): AcceptanceTokens | null {
    const acceptanceToken = readString(acceptance, 'acceptance_token');
    const acceptancePermalink = readString(acceptance, 'permalink');
    const personalAuthToken = readString(personal, 'acceptance_token');
    const personalAuthPermalink = readString(personal, 'permalink');
    if (
      acceptanceToken === null ||
      acceptancePermalink === null ||
      personalAuthToken === null ||
      personalAuthPermalink === null
    ) {
      return null;
    }
    return { acceptanceToken, acceptancePermalink, personalAuthToken, personalAuthPermalink };
  }

  private toTransaction(data: Json | null): Result<GatewayTransaction, AppError> {
    const id = readString(data, 'id');
    const reference = readString(data, 'reference');
    const status = readString(data, 'status');
    const amountInCents = readNumber(data, 'amount_in_cents');
    const currency = readString(data, 'currency');
    if (
      id === null ||
      reference === null ||
      status === null ||
      amountInCents === null ||
      currency === null
    ) {
      this.logger.error('La pasarela devolvió una transacción con forma inesperada');
      return err(AppErrors.gatewayUnavailable());
    }
    if (!isGatewayStatus(status)) {
      this.logger.error(`La pasarela devolvió un estado desconocido: ${status}`);
      return err(AppErrors.gatewayUnavailable());
    }
    return ok({
      id,
      reference,
      status,
      statusMessage: readString(data, 'status_message'),
      amountInCents,
      currency,
    });
  }

  private privateHeaders(): Record<string, string> {
    return { authorization: `Bearer ${this.config.privateKey}` };
  }

  private async send(
    method: 'GET' | 'POST',
    path: string,
    headers: Record<string, string>,
    body?: unknown,
  ): Promise<Outcome> {
    let response: Response;
    try {
      response = await this.fetchFn(`${this.config.apiUrl}${path}`, {
        method,
        headers: body === undefined ? headers : { ...headers, 'content-type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (error) {
      const name = readString(asRecord(error), 'name') ?? 'unknown';
      this.logger.error(`La pasarela no respondió (${name})`);
      return { kind: 'unavailable' };
    }
    const status = response.status;
    if (status >= 500) {
      this.logger.error(`La pasarela respondió ${status}`);
      return { kind: 'unavailable' };
    }
    if (status === 401 || status === 403) {
      this.logger.error(`La pasarela respondió ${status}: revisar las llaves configuradas`);
      return { kind: 'unavailable' };
    }
    if (status === 404) return { kind: 'not-found' };
    const parsed: unknown = await response.json().catch(() => null);
    if (status >= 400) return { kind: 'client-error', status, body: parsed };
    return { kind: 'success', status, body: parsed };
  }

  private logGatewayError(operation: string, status: number, body: unknown): void {
    const error = asRecord(asRecord(body)?.error);
    const type = readString(error, 'type');
    const messages = JSON.stringify(error?.messages ?? null);
    this.logger.warn(`Pasarela ${operation} ${status} type=${type} messages=${messages}`);
  }
}
