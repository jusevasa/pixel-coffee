import { PaymentGateway } from '@/modules/payments/application/ports/out/payment-gateway.port';
import { GatewayTransaction } from '@/modules/payments/domain/gateway-transaction';
import { AppError } from '@/shared/app-error.types';
import { Result } from '@/shared/result.types';

export function lookupGatewayTransaction(
  gateway: PaymentGateway,
  transaction: { reference: string; wompiTransactionId: string | null },
): Promise<Result<GatewayTransaction | null, AppError>> {
  return transaction.wompiTransactionId
    ? gateway.findById(transaction.wompiTransactionId)
    : gateway.findByReference(transaction.reference);
}
