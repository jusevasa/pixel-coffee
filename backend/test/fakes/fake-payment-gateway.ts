import { PaymentGateway } from '@/modules/payments/application/ports/out/payment-gateway.port';
import { AcceptanceTokens } from '@/modules/payments/domain/interfaces/acceptance-tokens.interface';
import { ChargeRequest } from '@/modules/payments/domain/interfaces/charge-request.interface';
import { GatewayTransaction } from '@/modules/payments/domain/interfaces/gateway-transaction.interface';
import { AppErrors } from '@/shared/errors/app-errors';
import { AppError } from '@/shared/types/app-error.types';
import { Result } from '@/shared/types/result.types';
import { err, ok } from '@/shared/utils/result';

export class FakePaymentGateway implements PaymentGateway {
  tokens: Result<AcceptanceTokens, AppError> = ok({
    acceptanceToken: 'acceptance-token',
    acceptancePermalink: 'https://example.com/acceptance',
    personalAuthToken: 'personal-token',
    personalAuthPermalink: 'https://example.com/personal',
  });
  clientConfig: Result<Record<string, string>, AppError> = ok({
    publicKey: 'pub_test_fake',
    apiUrl: 'https://pasarela.example.com/v1',
    encryptionKey: '-----BEGIN PUBLIC KEY-----\nfake\n-----END PUBLIC KEY-----',
  });
  chargeResult: Result<GatewayTransaction, AppError> = err(AppErrors.gatewayUnavailable());
  lookups = new Map<string, Result<GatewayTransaction | null, AppError>>();
  chargeCalls: ChargeRequest[] = [];
  private readonly charged = new Map<string, number>();

  constructor(
    readonly provider: string = 'acquirer',
    readonly displayName: string = 'Acquirer',
  ) {}

  getAcceptanceTokens(): Promise<Result<AcceptanceTokens, AppError>> {
    return Promise.resolve(this.tokens);
  }

  getClientConfig(): Promise<Result<Record<string, string>, AppError>> {
    return Promise.resolve(this.clientConfig);
  }

  charge(request: ChargeRequest): Promise<Result<GatewayTransaction, AppError>> {
    this.chargeCalls.push(request);
    this.charged.set(request.reference, request.amountInCents);
    if (!this.chargeResult.ok) return Promise.resolve(this.chargeResult);
    return Promise.resolve(
      ok({ ...this.chargeResult.value, amountInCents: request.amountInCents }),
    );
  }

  findById(id: string): Promise<Result<GatewayTransaction | null, AppError>> {
    return Promise.resolve(this.asCharged(this.lookups.get(id) ?? ok(null)));
  }

  findByReference(reference: string): Promise<Result<GatewayTransaction | null, AppError>> {
    return Promise.resolve(this.asCharged(this.lookups.get(reference) ?? ok(null)));
  }

  private asCharged<T extends GatewayTransaction | null>(
    result: Result<T, AppError>,
  ): Result<T, AppError> {
    if (!result.ok || result.value === null) return result;
    const amountInCents = this.charged.get(result.value.reference);
    return amountInCents === undefined ? result : ok({ ...result.value, amountInCents });
  }
}
