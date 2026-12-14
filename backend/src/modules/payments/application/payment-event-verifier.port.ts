import { AppError } from '../../../shared/app-error';
import { Result } from '../../../shared/result';
import { GatewayStatus } from './payment-gateway.port';

export interface PaymentEvent {
  reference: string;
  wompiTransactionId: string;
  status: GatewayStatus;
  statusMessage: string | null;
}

export interface PaymentEventVerifier {
  verify(body: unknown, headerChecksum: string | undefined): Result<PaymentEvent | null, AppError>;
}

export const PAYMENT_EVENT_VERIFIER = Symbol('PAYMENT_EVENT_VERIFIER');

export interface WompiEventBody {
  event: string;
  data: Record<string, unknown>;
  signature: { properties: string[]; checksum: string };
  timestamp: number;
  environment?: string;
  sent_at?: string;
}
