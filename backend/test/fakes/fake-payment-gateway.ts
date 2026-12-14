import {
  AcceptanceTokens,
  ChargeRequest,
  GatewayTransaction,
  PaymentGateway,
} from '@/modules/payments/application/payment-gateway.port';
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
  tokenizationKey: Result<string, AppError> = ok(
    '-----BEGIN PUBLIC KEY-----\nfake\n-----END PUBLIC KEY-----',
  );
  chargeResult: Result<GatewayTransaction, AppError> = err(AppErrors.gatewayUnavailable());
  lookups = new Map<string, Result<GatewayTransaction | null, AppError>>();
  chargeCalls: ChargeRequest[] = [];

  getAcceptanceTokens(): Promise<Result<AcceptanceTokens, AppError>> {
    return Promise.resolve(this.tokens);
  }

  getTokenizationKey(): Promise<Result<string, AppError>> {
    return Promise.resolve(this.tokenizationKey);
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
