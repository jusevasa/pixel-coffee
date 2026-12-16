import { AcceptanceTokens } from '@/modules/payments/domain/acceptance-tokens';
import { ChargeRequest } from '@/modules/payments/domain/charge-request';
import { GatewayTransaction } from '@/modules/payments/domain/gateway-transaction';
import { AppError } from '@/shared/types/app-error.types';
import { Result } from '@/shared/types/result.types';

export interface PaymentGateway {
  readonly provider: string;
  readonly displayName: string;
  getAcceptanceTokens(): Promise<Result<AcceptanceTokens, AppError>>;
  getClientConfig(): Promise<Result<Record<string, string>, AppError>>;
  charge(request: ChargeRequest): Promise<Result<GatewayTransaction, AppError>>;
  findById(id: string): Promise<Result<GatewayTransaction | null, AppError>>;
  findByReference(reference: string): Promise<Result<GatewayTransaction | null, AppError>>;
}

export const PAYMENT_GATEWAY = Symbol('PAYMENT_GATEWAY');
