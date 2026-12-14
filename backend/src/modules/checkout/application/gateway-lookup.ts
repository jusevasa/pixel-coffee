import {
  GatewayTransaction,
  PaymentGateway,
} from '@/modules/payments/application/payment-gateway.port';
import { AppError } from '@/shared/app-error';
import { Result } from '@/shared/result';

export function lookupGatewayTransaction(
  gateway: PaymentGateway,
  transaction: { reference: string; wompiTransactionId: string | null },
): Promise<Result<GatewayTransaction | null, AppError>> {
  return transaction.wompiTransactionId
    ? gateway.findById(transaction.wompiTransactionId)
    : gateway.findByReference(transaction.reference);
}
