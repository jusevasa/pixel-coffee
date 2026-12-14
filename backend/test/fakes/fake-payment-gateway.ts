import { PaymentGateway } from '@/modules/payments/application/ports/out/payment-gateway.port';
import { AcceptanceTokens } from '@/modules/payments/domain/acceptance-tokens';
import { ChargeRequest } from '@/modules/payments/domain/charge-request';
import { GatewayTransaction } from '@/modules/payments/domain/gateway-transaction';
import { AppError } from '@/shared/app-error.types';
import { AppErrors } from '@/shared/app-errors';
import { err, ok } from '@/shared/result';
import { Result } from '@/shared/result.types';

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

  constructor(
    readonly provider: string = 'wompi',
    readonly displayName: string = 'Wompi',
  ) {}

  getAcceptanceTokens(): Promise<Result<AcceptanceTokens, AppError>> {
    return Promise.resolve(this.tokens);
  }

  getClientConfig(): Promise<Result<Record<string, string>, AppError>> {
    return Promise.resolve(this.clientConfig);
  }

  charge(request: ChargeRequest): Promise<Result<GatewayTransaction, AppError>> {
    this.chargeCalls.push(request);
    return Promise.resolve(this.chargeResult);
  }

  findById(id: string): Promise<Result<GatewayTransaction | null, AppError>> {
    return Promise.resolve(this.lookups.get(id) ?? ok(null));
  }

  findByReference(reference: string): Promise<Result<GatewayTransaction | null, AppError>> {
    return Promise.resolve(this.lookups.get(reference) ?? ok(null));
  }
}
