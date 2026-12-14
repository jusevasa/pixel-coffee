import { AppError } from '../../../shared/app-error';
import { Result } from '../../../shared/result';

export interface AcceptanceTokens {
  acceptanceToken: string;
  acceptancePermalink: string;
  personalAuthToken: string;
  personalAuthPermalink: string;
}

export type GatewayStatus = 'PENDING' | 'APPROVED' | 'DECLINED' | 'VOIDED' | 'ERROR';

export interface GatewayTransaction {
  id: string;
  reference: string;
  status: GatewayStatus;
  statusMessage: string | null;
}

export interface ChargeRequest {
  reference: string;
  amountInCents: number;
  customerEmail: string;
  customerFullName: string;
  customerPhone: string;
  cardToken: string;
  installments: number;
  acceptanceToken: string;
  personalAuthToken: string;
}

export interface PaymentGateway {
  getAcceptanceTokens(): Promise<Result<AcceptanceTokens, AppError>>;
  getTokenizationKey(): Promise<Result<string, AppError>>;
  charge(request: ChargeRequest): Promise<Result<GatewayTransaction, AppError>>;
  findById(id: string): Promise<Result<GatewayTransaction | null, AppError>>;
  findByReference(reference: string): Promise<Result<GatewayTransaction | null, AppError>>;
}

export const PAYMENT_GATEWAY = Symbol('PAYMENT_GATEWAY');
