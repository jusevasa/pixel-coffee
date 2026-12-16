import { AcceptanceTokens } from '@/modules/payments/domain/interfaces/acceptance-tokens.interface';
import { ChargeRequest } from '@/modules/payments/domain/interfaces/charge-request.interface';
import { GatewayTransaction } from '@/modules/payments/domain/interfaces/gateway-transaction.interface';
import { AppError } from '@/shared/types/app-error.types';
import { Result } from '@/shared/types/result.types';

export abstract class PaymentGateway {
  abstract readonly provider: string;
  abstract readonly displayName: string;
  abstract getAcceptanceTokens(): Promise<Result<AcceptanceTokens, AppError>>;
  abstract getClientConfig(): Promise<Result<Record<string, string>, AppError>>;
  abstract charge(request: ChargeRequest): Promise<Result<GatewayTransaction, AppError>>;
  abstract findById(id: string): Promise<Result<GatewayTransaction | null, AppError>>;
  abstract findByReference(reference: string): Promise<Result<GatewayTransaction | null, AppError>>;
}
