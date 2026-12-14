import {
  AcceptanceTokens,
  ChargeRequest,
  GatewayTransaction,
  PaymentGateway,
} from '../../src/modules/payments/application/payment-gateway.port';
import { AppError, AppErrors } from '../../src/shared/app-error';
import { err, ok, Result } from '../../src/shared/result';

export class FakePaymentGateway implements PaymentGateway {
  tokens: Result<AcceptanceTokens, AppError> = ok({
    acceptanceToken: 'acceptance-token',
    acceptancePermalink: 'https://example.com/acceptance',
    personalAuthToken: 'personal-token',
    personalAuthPermalink: 'https://example.com/personal',
  });
  chargeResult: Result<GatewayTransaction, AppError> = err(AppErrors.gatewayUnavailable());
  lookups = new Map<string, Result<GatewayTransaction | null, AppError>>();
  chargeCalls: ChargeRequest[] = [];

  getAcceptanceTokens(): Promise<Result<AcceptanceTokens, AppError>> {
    return Promise.resolve(this.tokens);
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
