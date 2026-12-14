import { TransactionRecord } from '@/modules/checkout/domain/records/transaction.record';
import { PaymentGatewayRegistry } from '@/modules/payments/application/ports/out/payment-gateway-registry.port';
import { GatewayTransaction } from '@/modules/payments/domain/gateway-transaction';
import { AppError } from '@/shared/app-error.types';
import { AppErrors } from '@/shared/app-errors';
import { err } from '@/shared/result';
import { Result } from '@/shared/result.types';

export function lookupGatewayTransaction(
  registry: PaymentGatewayRegistry,
  transaction: Pick<TransactionRecord, 'reference' | 'gatewayTransactionId' | 'paymentProvider'>,
): Promise<Result<GatewayTransaction | null, AppError>> {
  const gateway = registry.get(transaction.paymentProvider);
  if (!gateway) return Promise.resolve(err(AppErrors.gatewayUnavailable()));
  return transaction.gatewayTransactionId
    ? gateway.findById(transaction.gatewayTransactionId)
    : gateway.findByReference(transaction.reference);
}
